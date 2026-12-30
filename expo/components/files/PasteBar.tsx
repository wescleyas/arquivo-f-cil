import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { itemsLabel, type Pending } from "@/lib/files";
import { readable } from "@/lib/layout";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { BottomDock } from "./BottomDock";

/** The height the bar takes above the bottom edge, for the list and the toasts to clear it. */
export const PASTE_BAR_HEIGHT = 84;

type Props = { pending: Pending; busy: boolean; onCancel: () => void; onPaste: () => void };

/** Shown while something waits to be copied or moved: what it is, and the button that drops it in this folder. */
export function PasteBar({ pending, busy, onCancel, onPaste }: Props) {
  const colors = useThemeColors();
  return (
    <BottomDock fadeEnd={0.3}>
      <View style={readable} className="gap-inline px-margin">
        <Text numberOfLines={1} className="text-center text-[14px] text-muted-foreground">
          {pending.mode === "copy" ? "Copiando" : "Movendo"} {itemsLabel(pending.items)}
        </Text>
        {/* The two answers share the line evenly, each as wide as the other. */}
        <View className="flex-row items-center gap-stack">
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onCancel}
            className={cn("min-h-[44px] flex-1 items-center justify-center rounded-full bg-secondary px-item active:opacity-70", busy && "opacity-50")}
          >
            <Text numberOfLines={1} className="text-[16px] font-semibold text-foreground">
              Cancelar
            </Text>
          </Pressable>
          {busy ? (
            <View className="min-h-[44px] flex-1 flex-row items-center justify-center gap-inline rounded-full bg-secondary px-item">
              <ActivityIndicator color={colors.primary} />
              <Text numberOfLines={1} className="text-[16px] font-semibold text-foreground">
                {pending.mode === "copy" ? "Copiando…" : "Movendo…"}
              </Text>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={onPaste}
              className="min-h-[44px] flex-1 items-center justify-center rounded-full bg-primary px-item active:opacity-80"
            >
              <Text numberOfLines={1} className="text-[16px] font-semibold text-primary-foreground">
                Colar aqui
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </BottomDock>
  );
}
