import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ListRenderItem, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { FlatList, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { VIEWER_ACTIONS_HEIGHT, ViewerActions, ViewerBar } from "@/components/viewer/ViewerBar";
import { VideoPage } from "@/components/viewer/VideoPage";
import { ZoomImage } from "@/components/viewer/ZoomImage";
import { useToast } from "@/components/ui/Toast";
import { openFile, type OpenResult } from "@/lib/device-files";
import { detailsRoute } from "@/lib/details-route";
import { followIndex, kindOf, mediaOf, parentOf, viewerPosition, type Entry, type Pending, type Source } from "@/lib/files";
import { tick } from "@/lib/haptics";
import { setPending } from "@/lib/pending";
import { viewerColors } from "@/lib/theme";
import { useFolderEntries } from "@/lib/use-folder-entries";
import { useRemove } from "@/lib/use-remove";

const outsideMessages: Partial<Record<OpenResult, string>> = {
  example: "No celular, o arquivo abre no aplicativo escolhido",
  unavailable: "Instale a versão mais recente do aplicativo para abrir em outro aplicativo",
  failed: "Nenhum aplicativo do celular abriu este arquivo",
};

/** The photos and videos of a folder, or of whatever list the person came from, one per screen: swiped from one to the next, zoomed and played right here. */
export default function ViewerScreen() {
  const params = useLocalSearchParams<{ folder?: string; uri?: string; collection?: string; query?: string }>();
  const router = useRouter();
  const toast = useToast();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const folder = params.folder ?? "";
  const list = useRef<FlatList<Entry>>(null);
  // The same list the person was looking at: a folder, a gathering or the results of a search.
  const source = useMemo<Source>(
    () => ({ uri: folder, collection: params.collection || undefined, query: params.query || undefined }),
    [folder, params.collection, params.query],
  );
  const { entries, state } = useFolderEntries(source);
  const media = useMemo(() => mediaOf(entries), [entries]);
  const first = Math.max(0, media.findIndex((entry) => entry.uri === params.uri));
  const [index, setIndex] = useState<number | null>(null);
  const [bar, setBar] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const at = Math.min(index ?? first, Math.max(0, media.length - 1));
  const current = media[at];
  const remove = useRemove();

  // After a rename or a deletion the folder is read again: the viewer stays on the same file, under its new name too.
  const shown = useRef<{ uris: string[]; at: number }>({ uris: [], at: 0 });
  useEffect(() => {
    const uris = media.map((entry) => entry.uri);
    const before = shown.current;
    shown.current = { uris, at };
    if (before.uris.length === 0 || uris.length === 0 || before.uris === uris) return;
    if (before.uris.length === uris.length && before.uris.every((uri, position) => uri === uris[position])) return;
    const next = followIndex(before.uris, uris, before.at);
    shown.current = { uris, at: next };
    setIndex(next);
    list.current?.scrollToOffset({ offset: next * width, animated: false });
  }, [media, at, width]);

  // With nothing left to show, the viewer gives the folder back.
  const emptied = state.status === "ready" && media.length === 0 && shown.current.uris.length > 0;
  useEffect(() => {
    if (emptied) router.back();
  }, [emptied, router]);

  // A video keeps the strip: its own controls answer the taps.
  const showBar = bar || !current || kindOf(current.name) === "video";
  const toggleBar = useCallback(() => setBar((shown) => !shown), []);
  const settle = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => setIndex(Math.round(event.nativeEvent.contentOffset.x / width)),
    [width],
  );

  const renderItem = useCallback<ListRenderItem<Entry>>(
    ({ item, index: position }) =>
      kindOf(item.name) === "video" ? (
        <VideoPage
          uri={item.uri}
          poster={item.preview}
          name={item.name}
          width={width}
          height={height}
          reserve={VIEWER_ACTIONS_HEIGHT + insets.bottom}
          active={position === at}
        />
      ) : (
        <ZoomImage
          uri={item.preview ?? item.uri}
          name={item.name}
          width={width}
          height={height}
          active={position === at}
          onTap={toggleBar}
          onZoom={setZoomed}
        />
      ),
    [at, height, insets.bottom, toggleBar, width],
  );

  const openOutside = async () => {
    if (!current) return;
    const message = outsideMessages[await openFile(current)];
    if (message) toast.show({ message });
  };

  // Copying and moving go on in the folders: the viewer closes and the file waits to be pasted.
  const choose = (mode: Pending["mode"]) => {
    if (!current) return;
    tick();
    setPending({ mode, items: [{ uri: current.uri, name: current.name, isFolder: false }] });
    toast.show({ message: "Abra a pasta de destino e toque em Colar aqui" });
    router.back();
  };

  const rename = () => {
    if (!current) return;
    router.push({ pathname: "/rename", params: { uri: current.uri, parentUri: parentOf(current.uri), name: current.name, folder: "" } });
  };

  return (
    <View className="flex-1" style={{ backgroundColor: viewerColors.ground }}>
      <StatusBar style="light" hidden={!showBar} />
      {media.length > 0 ? (
        <FlatList
          ref={list}
          key={width}
          data={media}
          horizontal
          pagingEnabled
          scrollEnabled={!zoomed}
          showsHorizontalScrollIndicator={false}
          keyExtractor={(entry) => entry.uri}
          initialScrollIndex={first}
          getItemLayout={(_, position) => ({ length: width, offset: width * position, index: position })}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
          onScroll={settle}
          scrollEventThrottle={32}
          renderItem={renderItem}
        />
      ) : state.status === "loading" ? null : (
        <View className="flex-1 items-center justify-center px-margin">
          <Text className="text-center text-[17px]" style={{ color: viewerColors.inkSoft }}>
            Este arquivo não está mais nesta pasta.
          </Text>
        </View>
      )}
      {showBar ? (
        <ViewerBar
          title={current?.name ?? ""}
          position={current ? viewerPosition(at, media.length) : ""}
          onClose={() => router.back()}
          onDetails={() => {
            if (current) router.push(detailsRoute(current, parentOf(current.uri)));
          }}
          onOpenOutside={() => void openOutside()}
        />
      ) : null}
      {showBar && current ? (
        <ViewerActions
          onCopy={() => choose("copy")}
          onMove={() => choose("move")}
          onRename={rename}
          onDelete={() => remove([current])}
        />
      ) : null}
    </View>
  );
}
