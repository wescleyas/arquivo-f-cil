import { useIsFocused, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useMemo } from "react";
import Constants from "expo-constants";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HomeActions } from "@/components/files/HomeActions";
import { HomeBand } from "@/components/files/HomeBand";
import { PhonePlaces } from "@/components/files/PhonePlaces";
import { UpdateNotice } from "@/components/files/UpdateNotice";
import { useToast } from "@/components/ui/Toast";
import { phonePlacesAt, requestPhoneAccess, rootUriOf, storageSpace } from "@/lib/device-files";
import type { Place } from "@/lib/files";
import { tick } from "@/lib/haptics";
import { useSpaceByKind } from "@/lib/use-space";
import { useUpdate } from "@/lib/use-update";
import { useVolumes } from "@/lib/use-volumes";
import { useViewMode, viewKey } from "@/lib/view-mode";

export default function PlacesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const focused = useIsFocused();
  const mode = useViewMode(viewKey("home"));
  const snapshot = useVolumes();
  const update = useUpdate();

  // The phone's own memory: every folder at once, after the person allows it in Android's settings.
  const access = snapshot?.access ?? "unavailable";
  const phone = snapshot?.volumes.find((volume) => volume.primary);
  const phoneRoot = phone ? rootUriOf(phone) : null;
  const places = useMemo(
    () => (access === "granted" && phoneRoot && focused ? phonePlacesAt(phoneRoot) : []),
    [access, focused, phoneRoot],
  );
  const space = useMemo(() => (places.length > 0 ? storageSpace() : null), [places]);
  const root = places[0];
  const kinds = useSpaceByKind(root ? root.uri : null, focused);
  // Documents gathers the documents of the whole memory, so its line counts them all.
  const documents = kinds ? { items: kinds.counts[3] ?? 0, size: kinds.sizes[3] ?? 0 } : undefined;

  const open = useCallback(
    (place: Place) => {
      tick();
      router.push({ pathname: "/folder", params: { uri: place.uri, name: place.label, collection: place.collection ?? "" } });
    },
    [router],
  );

  const allow = useCallback(() => {
    tick();
    if (!requestPhoneAccess()) toast.show({ message: "Não foi possível abrir a tela de permissão do Android" });
  }, [toast]);

  return (
    // The screen ends above the phone's own bar at the bottom, so nothing scrolls underneath it.
    <View className="flex-1 bg-background" style={{ paddingBottom: insets.bottom }}>
      {focused ? <StatusBar style="light" /> : null}
      {/* Everything fits the screen: the folders take the room the band leaves and size themselves to it. */}
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} alwaysBounceVertical={false}>
        <HomeBand
          access={phoneRoot ? access : "unavailable"}
          ready={root != null || (access === "granted" && phoneRoot != null)}
          space={space}
          kinds={kinds}
          onOpen={() => open(root ?? { key: "root", label: "Memória interna", uri: phoneRoot ?? "" })}
          onAllow={allow}
        />
        {update.release ? <UpdateNotice release={update.release} onLater={update.dismiss} /> : null}
        {root ? (
          <HomeActions
            onSearch={() => {
              tick();
              router.push({ pathname: "/folder", params: { uri: root.uri, name: root.label, search: "1" } });
            }}
            onRecent={() => {
              tick();
              router.push({ pathname: "/folder", params: { uri: root.uri, name: "Recentes", collection: "recent" } });
            }}
            onTrash={() => {
              tick();
              router.push("/trash");
            }}
            onTools={() => {
              tick();
              router.push("/tools");
            }}
          />
        ) : null}
        <PhonePlaces places={places.slice(1)} mode={mode} onOpen={open} gathered={{ documents }} />
        {/* The version installed, so the person can tell whether an update went through. */}
        <Text className="pb-stack text-center text-[13px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          Arquivo Fácil {Constants.expoConfig?.version ?? ""}
        </Text>
      </ScrollView>
    </View>
  );
}
