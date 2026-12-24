// A photo's or a video's own picture, drawn small in place of its icon.
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

export type PreviewSource = { uri: string; video: boolean };

/**
 * Fills the box it is placed in with the file's picture, read small and kept for the next visit. Until the picture
 * arrives, and when the file has none to give, the icon passed as `children` stands in its place.
 */
export function Preview({ source, children }: { source?: PreviewSource; children: ReactNode }) {
  const colors = useThemeColors();
  const [status, setStatus] = useState<"waiting" | "shown" | "failed">("waiting");
  if (!source || status === "failed") return children;
  return (
    <>
      {status === "shown" ? null : children}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image
          source={{ uri: source.uri }}
          recyclingKey={source.uri}
          contentFit="cover"
          cachePolicy="memory-disk"
          accessible={false}
          onLoad={() => setStatus("shown")}
          onError={() => setStatus("failed")}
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
