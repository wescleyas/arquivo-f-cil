import { useIsFocused, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BottomDock } from "@/components/files/BottomDock";
import { PendriveBand } from "@/components/files/PendriveBand";
import { PhonePlaces } from "@/components/files/PhonePlaces";
import { RowDivider, SectionTitle } from "@/components/files/rows";
import { SavedFolderRow } from "@/components/files/SavedFolderRow";
import { GlassButton } from "@/components/ui/GlassButton";
import { useToast, useToastClearance } from "@/components/ui/Toast";
import { canBrowse, isExample, phonePlacesAt, pickFolder, requestPhoneAccess, rootUriOf, storageSpace } from "@/lib/device-files";
import { pendriveState, pickerStartUri, volumeIdOf, type Pendrive, type SavedFolder, type Volume } from "@/lib/files";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useSavedFolders } from "@/lib/use-saved-folders";
import { detectsPendrive, useVolumes } from "@/lib/use-volumes";

const BUTTON_HEIGHT = 50;

function folderIsOn(folder: SavedFolder, volume: Volume): boolean {
  return volumeIdOf(folder.uri) === volume.id || folder.uri.startsWith(`exemplo://${volume.id}/`);
}

export default function PlacesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const focused = useIsFocused();
  useToastClearance(BUTTON_HEIGHT + 16);

  const snapshot = useVolumes();
  const { folders, save, example, clearExample } = useSavedFolders();

  const pendrive: Pendrive = snapshot ? pendriveState(snapshot) : { state: "none" };
  const connected = pendrive.state === "connected" ? pendrive.volume : null;

  const open = useCallback(
    (folder: SavedFolder) => {
      router.push({ pathname: "/folder", params: { uri: folder.uri, name: folder.name } });
    },
    [router],
  );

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

  const header = (
    <View>
      <PendriveBand pendrive={pendrive} detects={detectsPendrive} onOpen={() => void grant(connected)} />
      <PhonePlaces
        places={places}
        space={space}
        needsAccess={access === "needed" && phoneRoot != null}
        onOpen={(place) => {
          tick();
          open({ uri: place.uri, name: place.label, removable: false });
        }}
        onAllow={allow}
      />
      <SectionTitle>Pastas liberadas</SectionTitle>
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
                onPress={clearExample}
                className="min-h-[44px] min-w-[44px] items-center justify-center px-item active:opacity-60"
              >
                <Text className="text-[15px] font-semibold text-primary">Limpar</Text>
              </Pressable>
            </View>
          ) : undefined
        }
        ItemSeparatorComponent={RowDivider}
        renderItem={({ item }) => <SavedFolderRow folder={item} onOpen={open} onRemove={remove} />}
      />
      <BottomDock fadeEnd={0.45}>
        <View style={readable} className="px-margin">
          <GlassButton label="Liberar uma pasta" prominent fullWidth systemImage="folder.badge.plus" onPress={() => void grant(null)} />
        </View>
      </BottomDock>
    </View>
  );
}
