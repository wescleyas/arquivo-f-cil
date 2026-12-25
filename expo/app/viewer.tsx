import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useMemo, useState } from "react";
import type { ListRenderItem, NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { FlatList, Text, useWindowDimensions, View } from "react-native";

import { ViewerBar } from "@/components/viewer/ViewerBar";
import { VideoPage } from "@/components/viewer/VideoPage";
import { ZoomImage } from "@/components/viewer/ZoomImage";
import { useToast } from "@/components/ui/Toast";
import { openFile, type OpenResult } from "@/lib/device-files";
import { kindOf, mediaOf, viewerPosition, type Entry } from "@/lib/files";
import { viewerColors } from "@/lib/theme";
import { useFolderEntries } from "@/lib/use-folder-entries";

const outsideMessages: Partial<Record<OpenResult, string>> = {
  example: "No celular, o arquivo abre no aplicativo escolhido",
  unavailable: "Instale a versão mais recente do aplicativo para abrir em outro aplicativo",
  failed: "Nenhum aplicativo do celular abriu este arquivo",
};

/** The photos and videos of a folder, one per screen: swiped from one to the next, zoomed and played right here. */
export default function ViewerScreen() {
  const params = useLocalSearchParams<{ folder?: string; uri?: string }>();
  const router = useRouter();
  const toast = useToast();
  const { width, height } = useWindowDimensions();
  const { entries, state } = useFolderEntries(params.folder ?? "");
  const media = useMemo(() => mediaOf(entries), [entries]);
  const first = Math.max(0, media.findIndex((entry) => entry.uri === params.uri));
  const [index, setIndex] = useState<number | null>(null);
  const [bar, setBar] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const at = Math.min(index ?? first, Math.max(0, media.length - 1));
  const current = media[at];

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
        <VideoPage uri={item.uri} poster={item.preview} name={item.name} width={width} height={height} active={position === at} />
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
    [at, height, toggleBar, width],
  );

  const openOutside = async () => {
    if (!current) return;
    const message = outsideMessages[await openFile(current)];
    if (message) toast.show({ message });
  };

  return (
    <View className="flex-1" style={{ backgroundColor: viewerColors.ground }}>
      <StatusBar style="light" hidden={!showBar} />
      {media.length > 0 ? (
        <FlatList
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
          onOpenOutside={() => void openOutside()}
        />
      ) : null}
    </View>
  );
}
