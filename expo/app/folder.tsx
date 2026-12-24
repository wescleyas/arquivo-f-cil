import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/components/ui/Toast";
import { listFolder, openFile, type Entry } from "@/lib/device-files";
import { formatBytes, kindOf, shortDate, type Kind } from "@/lib/files";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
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

function Row({ entry, onPress }: { entry: Entry; onPress: (entry: Entry) => void }) {
  const colors = useThemeColors();
  const details = useMemo(() => {
    try {
      return entry.details?.();
    } catch {
      return undefined;
    }
  }, [entry]);
  const kind = kindOf(entry.name, entry.isFolder);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir ${entry.name}`}
      onPress={() => onPress(entry)}
      style={readable}
      className="min-h-[64px] flex-row items-center gap-item px-margin active:opacity-60"
    >
      <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-secondary">
        <SymbolView {...kindSymbols[kind]} size={22} tintColor={entry.isFolder ? colors.primary : colors.mutedForeground} />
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
      {entry.isFolder ? (
        <SymbolView {...symbolProps("chevron.right")} size={18} tintColor={colors.mutedForeground} />
      ) : details?.modified ? (
        <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {shortDate(details.modified)}
        </Text>
      ) : null}
    </Pressable>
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

  useEffect(() => {
    setState({ status: "loading" });
    // The list is read after the screen has drawn its waiting rows.
    const timer = setTimeout(() => {
      try {
        setState({ status: "ready", entries: listFolder(uri) });
      } catch {
        setState({ status: "error" });
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [uri, attempt]);

  const press = useCallback(
    async (entry: Entry) => {
      tick();
      if (entry.isFolder) {
        router.push({ pathname: "/folder", params: { uri: entry.uri, name: entry.name } });
        return;
      }
      const result = await openFile(entry);
      if (result === "example") toast.show({ message: "No celular, o arquivo abre no aplicativo dele" });
      if (result === "unavailable") toast.show({ message: "Atualize o aplicativo instalado para abrir arquivos" });
      if (result === "failed") toast.show({ message: "Nenhum aplicativo do celular abriu este arquivo" });
    },
    [router, toast],
  );

  const entries = state.status === "ready" ? state.entries : [];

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
      <FlatList
        data={entries}
        keyExtractor={(entry) => entry.uri}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: insets.bottom + 32, paddingTop: 8 }}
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
                    <View className="h-[14px] rounded-full bg-muted" style={{ width: row % 2 ? "55%" : "72%" }} />
                    <View className="h-[10px] w-[64px] rounded-full bg-muted" />
                  </View>
                </View>
              ))}
            </View>
          ) : state.status === "error" ? (
            <View style={readable} className="gap-item px-margin pt-group">
              <Text className="text-[22px] font-bold text-foreground">Não foi possível ler esta pasta</Text>
              <Text className="text-[15px] leading-[21px] text-muted-foreground">
                O pendrive pode ter sido removido, ou a pasta precisa ser liberada de novo em Locais.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setAttempt((value) => value + 1)}
                className="mt-stack min-h-[50px] items-center justify-center self-start rounded-full bg-primary px-margin active:opacity-80"
              >
                <Text className="text-[17px] font-semibold text-primary-foreground">Tentar de novo</Text>
              </Pressable>
            </View>
          ) : (
            <View style={readable} className="px-margin pt-group">
              <Text className="text-[15px] text-muted-foreground">Esta pasta está vazia.</Text>
            </View>
          )
        }
        renderItem={({ item }) => <Row entry={item} onPress={(entry) => void press(entry)} />}
      />
    </View>
  );
}
