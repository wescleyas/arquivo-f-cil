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

type Props = { uri: string; poster?: string; name: string; width: number; height: number; active: boolean };

function Player({ video, uri, width, height }: { video: typeof VideoModule; uri: string; width: number; height: number }) {
  const player = video.useVideoPlayer(uri, (created) => {
    created.loop = false;
  });
  useEffect(() => {
    player.play();
  }, [player]);
  return <video.VideoView player={player} nativeControls contentFit="contain" style={{ width, height }} />;
}

export function VideoPage({ uri, poster, name, width, height, active }: Props) {
  // Only the video on screen holds a player; leaving it stops and frees it.
  if (Video && active) return <Player video={Video} uri={uri} width={width} height={height} />;
  return (
    <View style={{ width, height }} className="items-center justify-center">
      {poster ? <Image source={{ uri: poster }} contentFit="contain" accessibilityLabel={name} style={{ width, height }} /> : null}
      {Video ? null : (
        <View className="absolute bottom-0 left-0 right-0 p-margin" style={{ backgroundColor: viewerColors.scrim }}>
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
