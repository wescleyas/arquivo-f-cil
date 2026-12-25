import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ListRenderItem } from "react-native";
import { Alert, BackHandler, FlatList, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EntryItem } from "@/components/files/EntryItem";
import { EXTRACT_BAR_HEIGHT, ExtractBar } from "@/components/files/ExtractBar";
import { FolderEmpty, FolderError, FolderLoading } from "@/components/files/FolderStates";
import { PASTE_BAR_HEIGHT, PasteBar } from "@/components/files/PasteBar";
import { GridGap, RowDivider } from "@/components/files/rows";
import { SELECTION_BAR_HEIGHT, SelectionBar } from "@/components/files/SelectionBar";
import { HeaderActions } from "@/components/native/HeaderActions";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { isExample, openFile, pasteEntry, removeEntry, type OpenResult } from "@/lib/device-files";
import { hasPreview, isAtOrUnder, isZip, itemsLabel, pasteProblem, selectionTitle, toggleSelected, type Entry, type Pending } from "@/lib/files";
import { impact, success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { foldersChanged, setPending, usePending } from "@/lib/pending";
import { space, useThemeColors } from "@/lib/theme";
import { useExtract } from "@/lib/use-extract";
import { useFolderEntries } from "@/lib/use-folder-entries";
import { toggleViewMode, useViewMode, viewToggle } from "@/lib/view-mode";

/** What to say when a file did not open; nothing when it did. */
const openMessages: Partial<Record<OpenResult, string>> = {
  example: "No celular, o arquivo abre no aplicativo dele",
  unavailable: "Atualize o aplicativo instalado para abrir arquivos",
  failed: "Nenhum aplicativo do celular abriu este arquivo",
};

export default function FolderScreen() {
  const params = useLocalSearchParams<{ uri?: string; name?: string }>();
  const uri = params.uri ?? "";
  const name = params.name ?? "Pasta";
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const router = useRouter();
  const toast = useToast();
  const mode = useViewMode();
  const { state, entries, retry } = useFolderEntries(uri);
  const [busy, setBusy] = useState(false);
  const pending = usePending();
  const { extracting, extract, offer } = useExtract(uri, entries);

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
        router.push({ pathname: "/viewer", params: { folder: uri, uri: entry.uri } });
        return;
      }
      const message = openMessages[await openFile(entry)];
      if (message) toast.show({ message });
    },
    [offer, router, toast, uri],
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
        parentUri: uri,
      });
      setSelection(null);
      toast.show({ message: "Abra a pasta de destino e toque em Colar aqui" });
    },
    [toast, uri],
  );

  const rename = useCallback(
    (entry: Entry) => {
      setSelection(null);
      router.push({
        pathname: "/rename",
        params: { uri: entry.uri, parentUri: uri, name: entry.name, folder: entry.isFolder ? "1" : "" },
      });
    },
    [router, uri],
  );

  const remove = useCallback(
    (targets: Entry[]) => {
      if (targets.length === 0) return;
      const run = () => {
        const undos: (() => void)[] = [];
        const done: Entry[] = [];
        for (const entry of targets) {
          try {
            const undo = removeEntry(entry, uri);
            if (undo) undos.unshift(undo);
            done.push(entry);
          } catch {
            // Counted below as not deleted.
          }
        }
        setSelection(null);
        foldersChanged();
        if (done.length === 0) {
          toast.show({ message: "Não foi possível excluir. O local pode estar protegido contra alterações." });
          return;
        }
        if (pending?.items.some((item) => done.some((entry) => isAtOrUnder(item.uri, entry.uri)))) setPending(null);
        impact();
        const all = done.length === targets.length;
        toast.show({
          message: all
            ? `${itemsLabel(done)} ${done.length === 1 ? "excluído" : "excluídos"}`
            : `${done.length} de ${targets.length} itens excluídos. Os outros estão protegidos contra alterações.`,
          action:
            undos.length > 0
              ? {
                  label: "Desfazer",
                  onPress: () => {
                    for (const undo of undos) undo();
                    foldersChanged();
                  },
                }
              : undefined,
        });
      };
      // The phone has no trash, so a real deletion asks first; the example can be put back.
      if (isExample) {
        run();
        return;
      }
      const one = targets.length === 1 ? targets[0] : undefined;
      Alert.alert(
        `Excluir ${itemsLabel(targets)}?`,
        one
          ? one.isFolder
            ? "A pasta e tudo o que está nela serão apagados do aparelho. Não dá para desfazer."
            : "O arquivo será apagado do aparelho. Não dá para desfazer."
          : "Os itens selecionados, com tudo o que está nas pastas, serão apagados do aparelho. Não dá para desfazer.",
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Excluir", style: "destructive", onPress: run },
        ],
      );
    },
    [pending, toast, uri],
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
      foldersChanged();
    }
  }, [busy, entries, name, pending, toast, uri]);

  const toggle = viewToggle(mode);
  const grid = mode === "grid";

  // The same functions from one drawing to the next, so only the items that changed are drawn again.
  const open = useCallback((entry: Entry) => void press(entry), [press]);
  const chooseOne = useCallback((entry: Entry, action: Pending["mode"]) => choose([entry], action), [choose]);
  const removeOne = useCallback((entry: Entry) => remove([entry]), [remove]);
  const renderItem = useCallback<ListRenderItem<Entry>>(
    ({ item }) => (
      <EntryItem
        entry={item}
        mode={mode}
        selecting={selecting}
        selected={selected.has(item.uri)}
        onPress={open}
        onSelect={select}
        onRename={rename}
        onChoose={chooseOne}
        onDelete={removeOne}
        onExtract={extract}
      />
    ),
    [chooseOne, extract, mode, open, removeOne, rename, select, selected, selecting],
  );

  return (
    // The list ends above the phone's own bar at the bottom, so nothing scrolls underneath it.
    <View className="flex-1 bg-background" style={{ paddingBottom: insets.bottom }}>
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
                { icon: toggle.icon, label: toggle.label, onPress: toggleViewMode },
                { icon: "checkmark.circle", label: "Selecionar", onPress: () => setSelection([]) },
                {
                  icon: "folder.badge.plus",
                  android: "create_new_folder",
                  label: "Nova pasta",
                  onPress: () => router.push({ pathname: "/new-folder", params: { uri } }),
                },
              ]
        }
      />
      <FlatList
        key={mode}
        data={entries}
        numColumns={grid ? 2 : 1}
        columnWrapperStyle={grid ? [readable, { gap: space.item, paddingHorizontal: space.margin }] : undefined}
        keyExtractor={(entry) => entry.uri}
        contentInsetAdjustmentBehavior="automatic"
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={7}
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
            <FolderEmpty />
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
    </View>
  );
}
