// One video of the viewer: its first picture while it waits beside the one on screen, the player once it is on screen.
import { requireOptionalNativeModule } from "expo";
import { Image } from "expo-image";
import type * as VideoModule from "expo-video";
import { useEffect } from "react";
import { Text, View } from "react-native";

import { isExample } from "@/lib/device-files";
import { viewerColors } from "@/lib/theme";

// Missing in an installed app built before videos played here.
const Video: typeof VideoModule | null = !isExample && requireOptionalNativeModule("ExpoVideo") ? require("expo-video") : null;

type Props = {
  uri: string;
  poster?: string;
  name: string;
  width: number;
  height: number;
  /** The room kept free at the bottom for the viewer's actions, so the player's own controls stay reachable. */
  reserve: number;
  active: boolean;
};

function Player({ video, uri, width, height }: { video: typeof VideoModule; uri: string; width: number; height: number }) {
  const player = video.useVideoPlayer(uri, (created) => {
    created.loop = false;
  });
  useEffect(() => {
    player.play();
  }, [player]);
  return <video.VideoView player={player} nativeControls contentFit="contain" style={{ width, height }} />;
}

export function VideoPage({ uri, poster, name, width, height, reserve, active }: Props) {
  const room = height - reserve;
  // Only the video on screen holds a player; leaving it stops and frees it.
  if (Video && active) {
    return (
      <View style={{ width, height }}>
        <Player video={Video} uri={uri} width={width} height={room} />
      </View>
    );
  }
  return (
    <View style={{ width, height }}>
      {poster ? <Image source={{ uri: poster }} contentFit="contain" accessibilityLabel={name} style={{ width, height: room }} /> : null}
      {Video ? null : (
        <View className="absolute left-0 right-0 p-margin" style={{ bottom: reserve, backgroundColor: viewerColors.scrim }}>
          <Text className="text-center text-[15px]" style={{ color: viewerColors.ink }}>
            {isExample
              ? "No celular, o vídeo toca aqui."
              : "Instale a versão mais recente do aplicativo para os vídeos tocarem aqui. O botão no alto abre o vídeo em outro aplicativo."}
          </Text>
        </View>
      )}
    </View>
  );
}
