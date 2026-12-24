import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { LinearGradient } from "expo-linear-gradient";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnchoredMenu } from "@/components/native/AnchoredMenu";
import { HeaderActions } from "@/components/native/HeaderActions";
import { GlassButton } from "@/components/ui/GlassButton";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import {
  isExample,
  listFolder,
  openFile,
  pasteEntry,
  removeEntry,
  type Entry,
} from "@/lib/device-files";
import { formatBytes, kindOf, pasteProblem, shortDate, type Kind, type Pending } from "@/lib/files";
import { impact, success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { foldersChanged, setPending, useFoldersVersion, usePending } from "@/lib/pending";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type State = { status: "loading" } | { status: "ready"; entries: Entry[] } | { status: "error" };

const kindSymbols: Record<Kind, ReturnType<typeof symbolProps>> = {
  folder: symbolProps("folder.fill"),
  image: symbolProps("photo", { android: "image" }),
  audio: symbolProps("music.note"),
  video: symbolProps("film", { android: "movie" }),
  pdf: symbolProps("doc.text"),
  archive: symbolProps("archivebox", { android: "folder_zip" }),
  doc: symbolProps("doc.text"),
};

const BAR_HEIGHT = 96;

type RowProps = {
  entry: Entry;
  onPress: (entry: Entry) => void;
  onChoose: (entry: Entry, mode: Pending["mode"]) => void;
  onDelete: (entry: Entry) => void;
};

function Row({ entry, onPress, onChoose, onDelete }: RowProps) {
  const colors = useThemeColors();
  const [menu, setMenu] = useState(false);
  const details = useMemo(() => {
    try {
      return entry.details?.();
    } catch {
      return undefined;
    }
  }, [entry]);
  const kind = kindOf(entry.name, entry.isFolder);
  return (
    <View style={readable} className="flex-row items-center pl-margin pr-stack">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Abrir ${entry.name}`}
        onPress={() => onPress(entry)}
        onLongPress={() => setMenu(true)}
        className="min-h-[64px] flex-1 flex-row items-center gap-item active:opacity-60"
      >
        <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-secondary">
          <SymbolView
            {...kindSymbols[kind]}
            size={22}
            tintColor={entry.isFolder ? colors.primary : colors.mutedForeground}
          />
        </View>
        <View className="flex-1">
          <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
            {entry.name}
          </Text>
          {details ? (
            <Text numberOfLines={1} className="text-[15px] text-muted-foreground">
              {formatBytes(details.size)}
            </Text>
          ) : null}
        </View>
        {!entry.isFolder && details?.modified ? (
          <Text
            className="text-[15px] text-muted-foreground"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {shortDate(details.modified)}
          </Text>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ações de ${entry.name}`}
        onPress={() => setMenu(true)}
        className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("ellipsis")} size={20} tintColor={colors.mutedForeground} />
        <AnchoredMenu
          open={menu}
          onClose={() => setMenu(false)}
          items={[
            { label: "Copiar", icon: "doc.on.doc", onPress: () => onChoose(entry, "copy") },
            { label: "Mover", icon: "folder", onPress: () => onChoose(entry, "move") },
            { label: "Excluir", icon: "trash", destructive: true, onPress: () => onDelete(entry) },
          ]}
        />
      </Pressable>
    </View>
  );
}

export default function FolderScreen() {
  const params = useLocalSearchParams<{ uri?: string; name?: string }>();
  const uri = params.uri ?? "";
  const name = params.name ?? "Pasta";
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const router = useRouter();
  const toast = useToast();
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const pending = usePending();
  const version = useFoldersVersion();
  const shown = useRef("");
  useToastClearance(pending ? BAR_HEIGHT + 16 : 0);

  useEffect(() => {
    // The waiting rows are only for a first read; after a change the list is swapped in place.
    const key = `${uri}#${attempt}`;
    if (shown.current !== key) setState({ status: "loading" });
    shown.current = key;
    // The list is read after the screen has drawn its waiting rows.
    const timer = setTimeout(() => {
      try {
        setState({ status: "ready", entries: listFolder(uri) });
      } catch {
        setState({ status: "error" });
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [uri, attempt, version]);

  const press = useCallback(
    async (entry: Entry) => {
      tick();
      if (entry.isFolder) {
        router.push({ pathname: "/folder", params: { uri: entry.uri, name: entry.name } });
        return;
      }
      const result = await openFile(entry);
      if (result === "example")
        toast.show({ message: "No celular, o arquivo abre no aplicativo dele" });
      if (result === "unavailable")
        toast.show({ message: "Atualize o aplicativo instalado para abrir arquivos" });
      if (result === "failed")
        toast.show({ message: "Nenhum aplicativo do celular abriu este arquivo" });
    },
    [router, toast],
  );

  const entries = state.status === "ready" ? state.entries : [];

  const choose = useCallback(
    (entry: Entry, mode: Pending["mode"]) => {
      tick();
      setPending({
        mode,
        uri: entry.uri,
        name: entry.name,
        isFolder: entry.isFolder,
        parentUri: uri,
      });
      toast.show({ message: "Abra a pasta de destino e toque em Colar aqui" });
    },
    [toast, uri],
  );

  const remove = useCallback(
    (entry: Entry) => {
      const run = () => {
        try {
          const undo = removeEntry(entry, uri);
          if (pending && (pending.uri === entry.uri || pending.uri.startsWith(`${entry.uri}/`)))
            setPending(null);
          impact();
          foldersChanged();
          toast.show({
            message: `${entry.name} excluído`,
            action: undo
              ? {
                  label: "Desfazer",
                  onPress: () => {
                    undo();
                    foldersChanged();
                  },
                }
              : undefined,
          });
        } catch {
          toast.show({
            message: "Não foi possível excluir. O local pode estar protegido contra alterações.",
          });
        }
      };
      // The phone has no trash, so a real deletion asks first; the example can be put back.
      if (isExample) {
        run();
        return;
      }
      Alert.alert(
        `Excluir ${entry.name}?`,
        entry.isFolder
          ? "A pasta e tudo o que está nela serão apagados do aparelho. Não dá para desfazer."
          : "O arquivo será apagado do aparelho. Não dá para desfazer.",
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
    setBusy(true);
    try {
      await pasteEntry(pending, uri);
      success();
      toast.show({
        message:
          pending.mode === "copy"
            ? `${pending.name} copiado para ${name}`
            : `${pending.name} movido para ${name}`,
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

  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          headerShown: true,
          title: name,
          headerBackTitle: "Locais",
          headerShadowVisible: false,
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.foreground },
          headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
        }}
      />
      <HeaderActions
        tint={colors.primary}
        actions={[
          {
            icon: "folder.badge.plus",
            android: "create_new_folder",
            label: "Nova pasta",
            onPress: () => router.push({ pathname: "/new-folder", params: { uri } }),
          },
        ]}
      />
      <FlatList
        data={entries}
        keyExtractor={(entry) => entry.uri}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingBottom: insets.bottom + 32 + (pending ? BAR_HEIGHT + 32 : 0),
          paddingTop: 8,
        }}
        ItemSeparatorComponent={() => (
          <View style={readable}>
            <View className="h-hairline bg-border" style={{ marginLeft: 72 }} />
          </View>
        )}
        ListEmptyComponent={
          state.status === "loading" ? (
            <View style={readable} accessibilityLabel="Lendo a pasta">
              {[0, 1, 2, 3, 4, 5].map((row) => (
                <View key={row} className="min-h-[64px] flex-row items-center gap-item px-margin">
                  <View className="h-[40px] w-[40px] rounded-control bg-muted" />
                  <View className="flex-1 gap-stack">
                    <View
                      className="h-[14px] rounded-full bg-muted"
                      style={{ width: row % 2 ? "55%" : "72%" }}
                    />
                    <View className="h-[10px] w-[64px] rounded-full bg-muted" />
                  </View>
                </View>
              ))}
            </View>
          ) : state.status === "error" ? (
            <View style={readable} className="gap-item px-margin pt-group">
              <Text className="text-[22px] font-bold text-foreground">
                Não foi possível ler esta pasta
              </Text>
              <Text className="text-[15px] leading-[21px] text-muted-foreground">
                O Android protege algumas pastas do sistema. Se não for o caso, o pendrive pode ter
                sido removido ou o acesso precisa ser permitido de novo em Locais.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setAttempt((value) => value + 1)}
                className="mt-stack min-h-[50px] items-center justify-center self-start rounded-full bg-primary px-margin active:opacity-80"
              >
                <Text className="text-[17px] font-semibold text-primary-foreground">
                  Tentar de novo
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={readable} className="px-margin pt-group">
              <Text className="text-[15px] leading-[21px] text-muted-foreground">
                Esta pasta está vazia. Crie uma pasta pelo botão no alto ou traga arquivos de outro
                lugar.
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => (
          <Row
            entry={item}
            onPress={(entry) => void press(entry)}
            onChoose={choose}
            onDelete={remove}
          />
        )}
      />
      {pending ? (
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            paddingBottom: insets.bottom + 16,
            paddingTop: 32,
          }}
        >
          <LinearGradient
            pointerEvents="none"
            colors={[`${colors.background}00`, colors.background, colors.background]}
            locations={[0, 0.3, 1]}
            style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
          />
          <View style={readable} className="gap-stack px-margin">
            <Text numberOfLines={1} className="text-[15px] text-muted-foreground">
              {pending.mode === "copy" ? "Copiando" : "Movendo"} {pending.name}
            </Text>
            <View className="flex-row items-center gap-item">
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => setPending(null)}
                className="min-h-[50px] min-w-[44px] items-center justify-center active:opacity-60"
              >
                <Text className="text-[17px] font-semibold text-primary">Cancelar</Text>
              </Pressable>
              <View className="flex-1">
                {busy ? (
                  <View className="min-h-[50px] flex-row items-center justify-center gap-stack rounded-full bg-secondary">
                    <ActivityIndicator color={colors.primary} />
                    <Text className="text-[17px] font-semibold text-foreground">
                      {pending.mode === "copy" ? "Copiando…" : "Movendo…"}
                    </Text>
                  </View>
                ) : (
                  <GlassButton
                    label="Colar aqui"
                    prominent
                    fullWidth
                    onPress={() => void paste()}
                  />
                )}
              </View>
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}
