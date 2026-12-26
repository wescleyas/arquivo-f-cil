import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ListRenderItem } from "react-native";
import { BackHandler, FlatList, KeyboardAvoidingView, Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EntryItem } from "@/components/files/EntryItem";
import { EXTRACT_BAR_HEIGHT, ExtractBar } from "@/components/files/ExtractBar";
import { FolderEmpty, FolderError, FolderLoading } from "@/components/files/FolderStates";
import { PASTE_BAR_HEIGHT, PasteBar } from "@/components/files/PasteBar";
import { PinItem } from "@/components/files/Pins";
import { GridGap, RowDivider } from "@/components/files/rows";
import { SearchBar } from "@/components/files/SearchBar";
import { SELECTION_BAR_HEIGHT, SelectionBar } from "@/components/files/SelectionBar";
import { HeaderActions } from "@/components/native/HeaderActions";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { detailsRoute } from "@/lib/details-route";
import { collectionAt, fromRoute, openFile, pasteEntry, pinsAt, setAsideAt, type OpenResult } from "@/lib/device-files";
import {
  hasPreview,
  isPin,
  isSetAside,
  isSpread,
  isZip,
  itemsLabel,
  parentOf,
  pasteProblem,
  selectionTitle,
  toggleSelected,
  withPins,
  type Collection,
  type Entry,
  type Order,
  type Pending,
  type Source,
} from "@/lib/files";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { orderNames, setOrder, toggleHidden, useListing } from "@/lib/listing";
import { foldersChanged, setPending, usePending } from "@/lib/pending";
import { space, useThemeColors } from "@/lib/theme";
import { useExtract } from "@/lib/use-extract";
import { useFolderEntries } from "@/lib/use-folder-entries";
import { useFolderStats } from "@/lib/use-folder-stats";
import { useRemove } from "@/lib/use-remove";
import { toggleViewMode, useViewMode, viewKey, viewToggle } from "@/lib/view-mode";

/** What to say when a file did not open; nothing when it did. */
const openMessages: Partial<Record<OpenResult, string>> = {
  example: "No celular, o arquivo abre no aplicativo dele",
  unavailable: "Atualize o aplicativo instalado para abrir arquivos",
  failed: "Nenhum aplicativo do celular abriu este arquivo",
};

const orders: Order[] = ["name", "date", "size"];

/** What leads a list that is not in alphabetical order, so the person knows why. */
const orderLines: Record<Order, string | null> = { name: null, date: "Mais novos primeiro", size: "Maiores primeiro" };

export default function FolderScreen() {
  const params = useLocalSearchParams<{ uri?: string; name?: string; collection?: string; search?: string }>();
  const uri = fromRoute(params.uri);
  const name = params.name ?? "Pasta";
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const router = useRouter();
  const toast = useToast();
  // Each folder keeps its own choice of list or grid.
  const viewId = viewKey({ uri, collection: params.collection || undefined });
  const mode = useViewMode(viewId);
  const listing = useListing();

  // The search of this folder and of everything inside it: what is typed is looked for a moment after the typing stops.
  const [searching, setSearching] = useState(params.search === "1");
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const wait = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(wait);
  }, [text]);

  const gathered = useMemo(() => (params.collection ? collectionAt(params.collection) : null), [params.collection]);
  const source = useMemo<Source>(
    () => ({ uri, collection: params.collection || undefined, query: searching && query ? query : undefined }),
    [params.collection, query, searching, uri],
  );
  // A gathering or a search brings files from many folders: nothing is created or pasted into it.
  const spread = isSpread(source);
  const recent = gathered?.show === "recent";
  const { state, entries: read, retry } = useFolderEntries(source);
  // Pictures and Movies lead with gatherings from elsewhere; a folder they already stand for is not listed twice.
  const pins = useMemo(() => (spread ? [] : pinsAt(uri)), [spread, uri]);
  // A folder another shortcut stands for stays out while it holds nothing: WhatsApp's old folder inside Pictures.
  const aside = useMemo(() => {
    const names = spread ? [] : setAsideAt(uri);
    return names.length > 0 ? read.find((entry) => entry.isFolder && isSetAside(entry.name, names)) : undefined;
  }, [read, spread, uri]);
  const asideStats = useFolderStats(aside?.uri ?? null);
  const hideAside = aside !== undefined && !(asideStats && asideStats.items > 0);
  const entries = useMemo(() => {
    if (pins.length === 0 && !hideAside) return read;
    const stood = new Set(pins.flatMap((pin) => pin.roots));
    return read.filter((entry) => !stood.has(entry.uri) && !(hideAside && entry === aside));
  }, [aside, hideAside, pins, read]);
  // The gatherings sit among the folder's own folders, drawn like them.
  const rows = useMemo(() => withPins(entries, pins), [entries, pins]);
  const [busy, setBusy] = useState(false);
  const waiting = usePending();
  const pending = spread ? null : waiting;
  const { extracting, extract, offer } = useExtract(spread ? null : entries);

  // The addresses being selected; null while the folder is simply being browsed.
  const [selection, setSelection] = useState<string[] | null>(null);
  const selecting = selection !== null;
  const selected = useMemo(() => new Set(selection), [selection]);
  const chosen = useMemo(() => entries.filter((entry) => selected.has(entry.uri)), [entries, selected]);
  const dock = extracting ? EXTRACT_BAR_HEIGHT : selecting ? SELECTION_BAR_HEIGHT : pending ? PASTE_BAR_HEIGHT : 0;
  useToastClearance(dock ? dock + 16 : 0);

  // On Android the back button leaves the selection before it leaves the folder.
  useEffect(() => {
    if (!selecting) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setSelection(null);
      return true;
    });
    return () => subscription.remove();
  }, [selecting]);

  const press = useCallback(
    async (entry: Entry) => {
      tick();
      if (entry.isFolder) {
        router.push({ pathname: "/folder", params: { uri: entry.uri, name: entry.name } });
        return;
      }
      // A zip is opened by taking its files out.
      if (isZip(entry.name)) {
        offer(entry);
        return;
      }
      // A photo or a video opens here, among the others of its folder.
      if (hasPreview(entry.name)) {
        router.push({
          pathname: "/viewer",
          params: { folder: uri, uri: entry.uri, collection: source.collection ?? "", query: source.query ?? "" },
        });
        return;
      }
      const message = openMessages[await openFile(entry)];
      if (message) toast.show({ message });
    },
    [offer, router, source.collection, source.query, toast, uri],
  );

  const select = useCallback((entry: Entry) => {
    tick();
    setSelection((current) => toggleSelected(current ?? [], entry.uri));
  }, []);

  const choose = useCallback(
    (targets: Entry[], mode: Pending["mode"]) => {
      if (targets.length === 0) return;
      tick();
      setPending({
        mode,
        items: targets.map((entry) => ({ uri: entry.uri, name: entry.name, isFolder: entry.isFolder })),
      });
      setSelection(null);
      toast.show({ message: "Abra a pasta de destino e toque em Colar aqui" });
    },
    [toast],
  );

  const rename = useCallback(
    (entry: Entry) => {
      setSelection(null);
      router.push({
        pathname: "/rename",
        params: { uri: entry.uri, parentUri: parentOf(entry.uri), name: entry.name, folder: entry.isFolder ? "1" : "" },
      });
    },
    [router],
  );

  const clearSelection = useCallback(() => setSelection(null), []);
  const remove = useRemove(clearSelection);

  const openPin = useCallback(
    (pin: Collection) => {
      tick();
      router.push({ pathname: "/folder", params: { uri: pin.roots[0] ?? uri, name: pin.label, collection: pin.key } });
    },
    [router, uri],
  );

  const closeSearch = useCallback(() => {
    setSearching(false);
    setText("");
    setQuery("");
  }, []);

  const details = useCallback(
    (entry: Entry) => {
      setSelection(null);
      router.push(detailsRoute(entry, parentOf(entry.uri)));
    },
    [router],
  );

  const paste = useCallback(async () => {
    if (!pending || busy) return;
    const problem = pasteProblem(
      pending,
      uri,
      entries.map((entry) => entry.name),
    );
    if (problem) {
      toast.show({ message: problem });
      return;
    }
    const label = itemsLabel(pending.items);
    const many = pending.items.length > 1;
    setBusy(true);
    try {
      await pasteEntry(pending, uri);
      success();
      toast.show({
        message:
          pending.mode === "copy"
            ? `${label} ${many ? "copiados" : "copiado"} para ${name}`
            : `${label} ${many ? "movidos" : "movido"} para ${name}`,
      });
      setPending(null);
    } catch {
      toast.show({
        message:
          pending.mode === "copy"
            ? "Não foi possível copiar para esta pasta"
            : "Não foi possível mover para esta pasta",
      });
    } finally {
      setBusy(false);
      foldersChanged([uri, ...pending.items.map((item) => item.uri)]);
    }
  }, [busy, entries, name, pending, toast, uri]);

  const toggle = viewToggle(mode);
  const grid = mode === "grid";

  // The same functions from one drawing to the next, so only the items that changed are drawn again.
  const open = useCallback((entry: Entry) => void press(entry), [press]);
  const chooseOne = useCallback((entry: Entry, action: Pending["mode"]) => choose([entry], action), [choose]);
  const removeOne = useCallback((entry: Entry) => remove([entry]), [remove]);
  const renderItem = useCallback<ListRenderItem<Entry | Collection>>(
    ({ item }) =>
      isPin(item) ? (
        <PinItem pin={item} mode={mode} onOpen={openPin} />
      ) : (
      <EntryItem
        entry={item}
        mode={mode}
        selecting={selecting}
        selected={selected.has(item.uri)}
        spread={spread}
        onPress={open}
        onSelect={select}
        onRename={rename}
        onDetails={details}
        onChoose={chooseOne}
        onDelete={removeOne}
        onExtract={extract}
      />
      ),
    [chooseOne, details, extract, mode, open, openPin, removeOne, rename, select, selected, selecting, spread],
  );

  // What leads the list: a line when it is not a plain alphabetical folder.
  const line = [spread && state.status === "ready" && entries.length > 0 ? `${entries.length} ${entries.length === 1 ? "item" : "itens"}` : null, recent ? orderLines.date : orderLines[listing.order]]
    .filter(Boolean)
    .join(" · ");
  const lead =
    line && entries.length > 0 ? (
      <View style={readable} className="px-margin pb-stack">
        <Text className="text-[13px] font-semibold text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {line}
        </Text>
      </View>
    ) : undefined;

  return (
    // The list ends above the phone's own bar at the bottom, so nothing scrolls underneath it.
    <KeyboardAvoidingView
      className="bg-background"
      style={{ flex: 1, paddingBottom: insets.bottom }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Stack.Screen
        options={{
          headerShown: true,
          title: selecting ? selectionTitle(chosen.length) : name,
          headerBackTitle: "Voltar",
          headerBackVisible: !selecting,
          headerShadowVisible: false,
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.foreground },
          headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
        }}
      />
      <HeaderActions
        tint={colors.primary}
        actions={
          selecting
            ? [
                {
                  icon: "checklist",
                  label: "Selecionar tudo",
                  onPress: () => setSelection(entries.map((entry) => entry.uri)),
                },
                { icon: "xmark", label: "Cancelar seleção", onPress: () => setSelection(null) },
              ]
            : [
                { icon: "magnifyingglass", label: "Buscar", onPress: () => setSearching(true) },
                { icon: "checkmark.circle", label: "Selecionar", onPress: () => setSelection([]) },
                {
                  icon: "ellipsis.circle",
                  label: "Mais opções",
                  menu: [
                    ...(spread
                      ? []
                      : [
                          {
                            label: "Nova pasta",
                            icon: "folder.badge.plus" as const,
                            onPress: () => router.push({ pathname: "/new-folder", params: { uri } }),
                          },
                        ]),
                    { label: toggle.label, icon: toggle.icon, onPress: () => toggleViewMode(viewId) },
                    // The recent files are always the newest first.
                    ...(recent ? [] : orders)
                      .filter((order) => order !== listing.order)
                      .map((order) => ({ label: `Ordenar por ${orderNames[order]}`, icon: "arrow.up.arrow.down" as const, onPress: () => setOrder(order) })),
                    listing.hidden
                      ? { label: "Não mostrar itens ocultos", icon: "eye.slash" as const, onPress: toggleHidden }
                      : { label: "Mostrar itens ocultos", icon: "eye" as const, onPress: toggleHidden },
                  ],
                },
              ]
        }
      />
      {searching && !selecting ? (
        <SearchBar value={text} placeholder={`Buscar em ${name}`} onChange={setText} onClose={closeSearch} />
      ) : null}
      <FlatList
        key={mode}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={lead}
        data={rows}
        numColumns={grid ? 2 : 1}
        columnWrapperStyle={grid ? [readable, { gap: space.item, paddingHorizontal: space.margin }] : undefined}
        keyExtractor={(item) => (isPin(item) ? `gathered:${item.key}` : item.uri)}
        contentInsetAdjustmentBehavior="automatic"
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={5}
        contentContainerStyle={{
          paddingBottom: 24 + (dock ? dock + 40 : 0),
          paddingTop: grid ? space.item : space.stack,
        }}
        ItemSeparatorComponent={grid ? GridGap : RowDivider}
        ListEmptyComponent={
          state.status === "loading" ? (
            <FolderLoading />
          ) : state.status === "error" ? (
            <FolderError onRetry={retry} />
          ) : (
            <FolderEmpty
              kind={source.query ? "search" : recent ? "recent" : gathered ? "gathered" : "folder"}
              onCreate={spread ? undefined : () => router.push({ pathname: "/new-folder", params: { uri } })}
            />
          )
        }
        renderItem={renderItem}
      />
      {extracting ? (
        <ExtractBar extracting={extracting} />
      ) : selecting ? (
        <SelectionBar
          count={chosen.length}
          onCopy={() => choose(chosen, "copy")}
          onMove={() => choose(chosen, "move")}
          onRename={() => {
            const only = chosen[0];
            if (only) rename(only);
          }}
          onDelete={() => remove(chosen)}
        />
      ) : pending ? (
        <PasteBar pending={pending} busy={busy} onCancel={() => setPending(null)} onPaste={() => void paste()} />
      ) : null}
    </KeyboardAvoidingView>
  );
}
