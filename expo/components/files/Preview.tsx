// A photo's or a video's own picture, drawn small in place of its icon.
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { usePicture } from "@/lib/use-picture";

export type PreviewSource = { uri: string; video: boolean };

/**
 * Fills the box it is placed in with the file's picture, read small and kept for the next visit. Until the picture
 * arrives, and when the file has none to give, the icon passed as `children` stands in its place.
 */
export function Preview({ source, children }: { source?: PreviewSource; children: ReactNode }) {
  const colors = useThemeColors();
  const picture = usePicture(source);
  // What happened to the picture last drawn: a row that takes another file starts over.
  const [drawn, setDrawn] = useState<{ picture: string; status: "shown" | "failed" } | null>(null);
  const status = picture && drawn?.picture === picture ? drawn.status : "waiting";
  if (!source || !picture || status === "failed") return children;
  return (
    <>
      {status === "shown" ? null : children}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image
          source={{ uri: picture }}
          recyclingKey={picture}
          contentFit="cover"
          cachePolicy="memory-disk"
          accessible={false}
          onLoad={() => setDrawn({ picture, status: "shown" })}
          onError={() => setDrawn({ picture, status: "failed" })}
          style={StyleSheet.absoluteFill}
        />
        {source.video && status === "shown" ? (
          <View style={StyleSheet.absoluteFill} className="items-center justify-center">
            <View className="h-[22px] w-[22px] items-center justify-center rounded-full bg-background/80">
              <SymbolView {...symbolProps("play")} size={14} tintColor={colors.foreground} />
            </View>
          </View>
        ) : null}
      </View>
    </>
  );
}
