import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useThemeColors } from "@/lib/theme";

/** Holds a screen's main action above the bottom edge, with the list fading out behind it. */
export function BottomDock({ fadeEnd, children }: { fadeEnd: number; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingBottom: insets.bottom + 16, paddingTop: 32 }}
    >
      <LinearGradient
        pointerEvents="none"
        colors={[`${colors.background}00`, colors.background, colors.background]}
        locations={[0, fadeEnd, 1]}
        style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
      />
      {children}
    </View>
  );
}
