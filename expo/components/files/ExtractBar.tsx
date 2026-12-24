import { ActivityIndicator, Text, View } from "react-native";

import { readable } from "@/lib/layout";
import { hairline, useThemeColors } from "@/lib/theme";
import type { Extracting } from "@/lib/use-extract";

import { BottomDock } from "./BottomDock";

/** The height the bar takes above the bottom edge, for the list and the toasts to clear it. */
export const EXTRACT_BAR_HEIGHT = 64;

/** Shown while a zip is being extracted: which one, and how far along it is. */
export function ExtractBar({ extracting }: { extracting: Extracting }) {
  const colors = useThemeColors();
  return (
    <BottomDock fadeEnd={0.3}>
      <View style={readable} className="px-margin">
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={`Extraindo ${extracting.name}`}
          className="flex-row items-center gap-item rounded-card bg-card px-inset"
          style={{ minHeight: EXTRACT_BAR_HEIGHT, borderWidth: hairline, borderColor: colors.border }}
        >
          <ActivityIndicator color={colors.primary} />
          <View className="flex-1">
            <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
              Extraindo {extracting.name}
            </Text>
            {extracting.total > 0 ? (
              <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {extracting.done} de {extracting.total}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    </BottomDock>
  );
}
