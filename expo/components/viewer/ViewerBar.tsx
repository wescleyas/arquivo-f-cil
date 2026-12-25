// The strip over the top of the viewer: the way out, what is on screen and the way to another app.
import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { symbolProps } from "@/lib/symbols";
import { viewerColors } from "@/lib/theme";

type Props = { title: string; position: string; onClose: () => void; onOpenOutside: () => void };

export function ViewerBar({ title, position, onClose, onOpenOutside }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="absolute left-0 right-0 top-0 flex-row items-center gap-inline px-stack pb-stack"
      style={{ paddingTop: insets.top + 4, backgroundColor: viewerColors.scrim }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fechar"
        onPress={onClose}
        className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("xmark")} size={22} tintColor={viewerColors.ink} />
      </Pressable>
      <View className="flex-1">
        <Text numberOfLines={1} className="text-[17px] font-semibold" style={{ color: viewerColors.ink }}>
          {title}
        </Text>
        <Text className="text-[13px]" style={{ color: viewerColors.inkSoft, fontVariant: ["tabular-nums"] }}>
          {position}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Abrir em outro aplicativo"
        onPress={onOpenOutside}
        className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("square.and.arrow.up")} size={22} tintColor={viewerColors.ink} />
      </Pressable>
    </View>
  );
}
