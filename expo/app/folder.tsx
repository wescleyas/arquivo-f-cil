import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, FlatList, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EntryRow } from "@/components/files/EntryRow";
import { FolderEmpty, FolderError, FolderLoading } from "@/components/files/FolderStates";
import { PASTE_BAR_HEIGHT, PasteBar } from "@/components/files/PasteBar";
import { RowDivider } from "@/components/files/rows";
import { HeaderActions } from "@/components/native/HeaderActions";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { isExample, openFile, pasteEntry, removeEntry, type OpenResult } from "@/lib/device-files";
import { isAtOrUnder, pasteProblem, type Entry, type Pending } from "@/lib/files";
import { impact, success, tick } from "@/lib/haptics";
import { foldersChanged, setPending, usePending } from "@/lib/pending";
import { useThemeColors } from "@/lib/theme";
import { useFolderEntries } from "@/lib/use-folder-entries";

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
  const { state, entries, retry } = useFolderEntries(uri);
  const [busy, setBusy] = useState(false);
  const pending = usePending();
  useToastClearance(pending ? PASTE_BAR_HEIGHT + 16 : 0);

  const press = useCallback(
    async (entry: Entry) => {
      tick();
      if (entry.isFolder) {
        router.push({ pathname: "/folder", params: { uri: entry.uri, name: entry.name } });
        return;
      }
      const message = openMessages[await openFile(entry)];
      if (message) toast.show({ message });
    },
    [router, toast],
  );

  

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
          if (pending && isAtOrUnder(pending.uri, entry.uri))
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
          paddingBottom: insets.bottom + 32 + (pending ? PASTE_BAR_HEIGHT + 32 : 0),
          paddingTop: 8,
        }}
        ItemSeparatorComponent={RowDivider}
        ListEmptyComponent={
          state.status === "loading" ? (
            <FolderLoading />
          ) : state.status === "error" ? (
            <FolderError onRetry={retry} />
          ) : (
            <FolderEmpty />
          )
        }
        renderItem={({ item }) => (
          <EntryRow entry={item} onPress={(entry) => void press(entry)} onChoose={choose} onDelete={remove} />
        )}
      />
      {pending ? (
        <PasteBar pending={pending} busy={busy} onCancel={() => setPending(null)} onPaste={() => void paste()} />
      ) : null}
    </View>
  );
}
