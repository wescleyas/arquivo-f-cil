import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlassButton } from "@/components/ui/GlassButton";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import {
  canBrowse,
  exampleSnapshot,
  isExample,
  loadSavedFolders,
  phonePlacesAt,
  pickFolder,
  requestPhoneAccess,
  rootUriOf,
  storageSpace,
  storeSavedFolders,
  type SavedFolder,
} from "@/lib/device-files";
import { formatBytes, pendriveState, pickerStartUri, volumeIdOf, type Pendrive, type Snapshot, type Volume } from "@/lib/files";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useBandColors, useThemeColors } from "@/lib/theme";
import { readVolumes, volumesAvailable, watchVolumes } from "@/modules/storage-volumes";

const detects = isExample || volumesAvailable;
const BUTTON_HEIGHT = 50;

const placeSymbols: Record<string, ReturnType<typeof symbolProps>> = {
  root: symbolProps("iphone"),
  download: symbolProps("square.and.arrow.down"),
  camera: symbolProps("camera"),
  pictures: symbolProps("photo", { android: "image" }),
  movies: symbolProps("film", { android: "movie" }),
  music: symbolProps("music.note"),
  documents: symbolProps("doc.text"),
};

function folderIsOn(folder: SavedFolder, volume: Volume): boolean {
  return volumeIdOf(folder.uri) === volume.id || folder.uri.startsWith(`exemplo://${volume.id}/`);
}

export default function PlacesScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const bandColors = useBandColors();
  const router = useRouter();
  const toast = useToast();
  const focused = useIsFocused();
  useToastClearance(BUTTON_HEIGHT + 16);

  const [snapshot, setSnapshot] = useState<Snapshot | null>(() => (isExample ? exampleSnapshot : readVolumes()));
  const [folders, setFolders] = useState<SavedFolder[]>([]);
  const [example, setExample] = useState(isExample);

  useEffect(() => {
    let alive = true;
    void loadSavedFolders().then((saved) => {
      if (alive) setFolders(saved);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (isExample || !volumesAvailable) return;
    const subscription = watchVolumes(setSnapshot);
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") setSnapshot(readVolumes());
    });
    return () => {
      subscription.remove();
      appState.remove();
    };
  }, []);

  const pendrive: Pendrive = snapshot ? pendriveState(snapshot) : { state: "none" };
  const connected = pendrive.state === "connected" ? pendrive.volume : null;

  const open = useCallback(
    (folder: SavedFolder) => {
      router.push({ pathname: "/folder", params: { uri: folder.uri, name: folder.name } });
    },
    [router],
  );

  const save = useCallback((next: SavedFolder[]) => {
    setFolders(next);
    void storeSavedFolders(next);
  }, []);

  // The phone's own memory: every folder at once, after the person allows it in Android's settings.
  const access = snapshot?.access ?? "unavailable";
  const phone = snapshot?.volumes.find((volume) => volume.primary);
  const phoneRoot = phone ? rootUriOf(phone) : null;
  const places = useMemo(
    () => (access === "granted" && phoneRoot && focused ? phonePlacesAt(phoneRoot) : []),
    [access, focused, phoneRoot],
  );
  const space = useMemo(() => (places.length > 0 ? storageSpace() : null), [places]);

  const allow = useCallback(() => {
    tick();
    if (!requestPhoneAccess()) toast.show({ message: "Não foi possível abrir a tela de permissão do Android" });
  }, [toast]);

  const grant = useCallback(
    async (volume: Volume | null) => {
      tick();
      // With every folder allowed, the pendrive opens straight away, without choosing a folder first.
      const root = volume && access === "granted" ? rootUriOf(volume) : null;
      if (volume && root && canBrowse(root)) {
        open({ uri: root, name: volume.name.trim() || "Pendrive", removable: true });
        return;
      }
      const known = volume ? folders.find((folder) => folderIsOn(folder, volume)) : undefined;
      if (known) {
        open(known);
        return;
      }
      const picked = await pickFolder(volume ? pickerStartUri(volume) : null, folders);
      if (!picked) {
        if (isExample) toast.show({ message: "As pastas de exemplo já estão na lista" });
        return;
      }
      save([picked, ...folders.filter((folder) => folder.uri !== picked.uri)]);
      open(picked);
    },
    [access, folders, open, save, toast],
  );

  const remove = useCallback(
    (folder: SavedFolder) => {
      const before = folders;
      save(folders.filter((item) => item.uri !== folder.uri));
      toast.show({ message: "Pasta tirada da lista", action: { label: "Desfazer", onPress: () => save(before) } });
    },
    [folders, save, toast],
  );

  // The pendrive announces itself: a toast with the way in when it arrives, a word when it leaves.
  const grantRef = useRef(grant);
  grantRef.current = grant;
  const lastId = useRef<string | null>(connected?.id ?? null);
  useEffect(() => {
    const id = connected?.id ?? null;
    if (id === lastId.current) return;
    if (id && connected) {
      success();
      toast.show({ message: "Pendrive conectado", action: { label: "Abrir", onPress: () => void grantRef.current(connected) } });
    } else if (lastId.current) {
      toast.show({ message: "Pendrive removido" });
    }
    lastId.current = id;
  }, [connected, toast]);

  let status = "Sem pendrive";
  let title = "Nenhum pendrive";
  let line: string | null = "Conecte um pendrive ao celular. Ele aparece aqui sozinho.";
  if (!detects) {
    status = "Pendrive";
    title = "Escolha o pendrive";
    line = "Neste aparelho o pendrive não aparece sozinho. Toque em Liberar uma pasta e escolha o pendrive.";
  } else if (connected) {
    status = "Conectado";
    title = connected.name.trim() || "Pendrive";
    line = connected.readOnly ? "Somente leitura." : null;
  } else if (pendrive.state === "preparing") {
    status = "Preparando";
    title = "Lendo o pendrive";
    line = "Aguarde alguns segundos.";
  }

  const header = (
    <View>
      <View
        style={{
          backgroundColor: bandColors.ground,
          paddingTop: insets.top + 20,
          paddingBottom: 32,
          paddingHorizontal: 20,
        }}
      >
        <View style={readable}>
          <View className="flex-row items-center gap-stack">
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: connected ? bandColors.lampHalo : bandColors.ground,
              }}
            >
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: connected ? bandColors.lamp : bandColors.ground,
                  borderWidth: connected ? 0 : 1.5,
                  borderColor: bandColors.ring,
                }}
              />
            </View>
            <Text style={{ color: bandColors.inkSoft, fontSize: 15, fontWeight: "600" }}>{status}</Text>
          </View>
          <Text
            accessibilityRole="header"
            numberOfLines={2}
            style={{ color: bandColors.ink, fontSize: 34, lineHeight: 41, fontWeight: "800", letterSpacing: -0.6, marginTop: 8 }}
          >
            {title}
          </Text>
          {line ? (
            <Text style={{ color: bandColors.inkSoft, fontSize: 15, lineHeight: 21, marginTop: 8 }}>{line}</Text>
          ) : null}
          {connected ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void grant(connected)}
              className="mt-inset min-h-[50px] flex-row items-center justify-center gap-stack self-start rounded-full px-margin active:opacity-80"
              style={{ backgroundColor: bandColors.button }}
            >
              <SymbolView {...symbolProps("externaldrive.fill", { android: "usb" })} size={20} tintColor={bandColors.buttonInk} />
              <Text style={{ color: bandColors.buttonInk, fontSize: 17, fontWeight: "700" }}>Abrir pendrive</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      {places.length > 0 || (access === "needed" && phoneRoot) ? (
        <View style={readable} className="px-margin pb-item pt-group">
          <Text accessibilityRole="header" className="text-[22px] font-bold text-foreground">
            No celular
          </Text>
        </View>
      ) : null}
      {places.map((place, index) => (
        <View key={place.key} style={readable} className="pl-margin pr-margin">
          {index > 0 ? <View className="h-hairline bg-border" style={{ marginLeft: 52 }} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Abrir ${place.label}`}
            onPress={() => {
              tick();
              open({ uri: place.uri, name: place.label, removable: false });
            }}
            className="min-h-[64px] flex-row items-center gap-item active:opacity-60"
          >
            <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-secondary">
              <SymbolView {...(placeSymbols[place.key] ?? symbolProps("folder.fill"))} size={22} tintColor={colors.primary} />
            </View>
            <View className="flex-1">
              <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
                {place.label}
              </Text>
              {place.key === "root" && space ? (
                <Text numberOfLines={1} className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {formatBytes(space.free)} livres de {formatBytes(space.total)}
                </Text>
              ) : null}
            </View>
            <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />
          </Pressable>
        </View>
      ))}
      {places.length === 0 && access === "needed" && phoneRoot ? (
        <View style={readable} className="gap-item px-margin">
          <Text className="text-[15px] leading-[21px] text-muted-foreground">
            Para mostrar todas as pastas da memória, o Android pede uma permissão. Na tela que abrir, ative a opção de
            acesso a todos os arquivos e volte para cá.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={allow}
            className="min-h-[50px] items-center justify-center self-start rounded-full bg-primary/15 px-margin active:bg-primary/20"
          >
            <Text className="text-[17px] font-semibold text-primary">Ver as pastas do celular</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={readable} className="px-margin pb-item pt-group">
        <Text accessibilityRole="header" className="text-[22px] font-bold text-foreground">
          Pastas liberadas
        </Text>
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      {focused ? <StatusBar style="light" /> : null}
      <FlatList
        data={folders}
        keyExtractor={(folder) => folder.uri}
        contentContainerStyle={{ paddingBottom: insets.bottom + BUTTON_HEIGHT + 64 }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={readable} className="px-margin">
            <Text className="text-[15px] leading-[21px] text-muted-foreground">
              As pastas que você liberar aparecem aqui.
            </Text>
          </View>
        }
        ListFooterComponent={
          example && folders.length > 0 ? (
            <View style={readable} className="mt-group flex-row items-center justify-between pl-margin pr-stack">
              <Text className="flex-1 text-[15px] text-muted-foreground">Pastas de exemplo</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setExample(false);
                  setFolders([]);
                }}
                className="min-h-[44px] min-w-[44px] items-center justify-center px-item active:opacity-60"
              >
                <Text className="text-[15px] font-semibold text-primary">Limpar</Text>
              </Pressable>
            </View>
          ) : undefined
        }
        ItemSeparatorComponent={() => (
          <View style={readable}>
            <View className="h-hairline bg-border" style={{ marginLeft: 72 }} />
          </View>
        )}
        renderItem={({ item }) => (
          <View style={readable} className="flex-row items-center pl-margin pr-stack">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Abrir ${item.name}`}
              onPress={() => open(item)}
              className="min-h-[64px] flex-1 flex-row items-center gap-item active:opacity-60"
            >
              <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-secondary">
                <SymbolView {...symbolProps("folder.fill")} size={22} tintColor={colors.primary} />
              </View>
              <View className="flex-1">
                <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
                  {item.name}
                </Text>
                <Text numberOfLines={1} className="text-[15px] text-muted-foreground">
                  {item.removable ? "No pendrive" : "No celular"}
                </Text>
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Tirar ${item.name} da lista`}
              onPress={() => remove(item)}
              className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
            >
              <SymbolView {...symbolProps("xmark")} size={18} tintColor={colors.mutedForeground} />
            </Pressable>
          </View>
        )}
      />
      <View
        pointerEvents="box-none"
        style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingBottom: insets.bottom + 16, paddingTop: 32 }}
      >
        <LinearGradient
          pointerEvents="none"
          colors={[`${colors.background}00`, colors.background, colors.background]}
          locations={[0, 0.45, 1]}
          style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
        />
        <View style={readable} className="px-margin">
          <GlassButton label="Liberar uma pasta" prominent fullWidth systemImage="folder.badge.plus" onPress={() => void grant(null)} />
        </View>
      </View>
    </View>
  );
}
