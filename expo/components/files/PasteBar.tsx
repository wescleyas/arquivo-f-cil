import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { GlassButton } from "@/components/ui/GlassButton";
import { itemsLabel, type Pending } from "@/lib/files";
import { readable } from "@/lib/layout";
import { useThemeColors } from "@/lib/theme";

import { BottomDock } from "./BottomDock";

/** The height the bar takes above the bottom edge, for the list and the toasts to clear it. */
export const PASTE_BAR_HEIGHT = 96;

type Props = { pending: Pending; busy: boolean; onCancel: () => void; onPaste: () => void };

/** Shown while something waits to be copied or moved: what it is, and the button that drops it in this folder. */
export function PasteBar({ pending, busy, onCancel, onPaste }: Props) {
  const colors = useThemeColors();
  return (
    <BottomDock fadeEnd={0.3}>
      <View style={readable} className="gap-stack px-margin">
        <Text numberOfLines={1} className="text-[15px] text-muted-foreground">
          {pending.mode === "copy" ? "Copiando" : "Movendo"} {itemsLabel(pending.items)}
        </Text>
        <View className="flex-row items-center gap-item">
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={onCancel}
            className="min-h-[50px] min-w-[44px] items-center justify-center active:opacity-60"
          >
            <Text className="text-[17px] font-semibold text-primary">Cancelar</Text>
          </Pressable>
          <View className="flex-1">
            {busy ? (
              <View className="min-h-[50px] flex-row items-center justify-center gap-stack rounded-full bg-secondary">
                <ActivityIndicator color={colors.primary} />
                <Text className="text-[17px] font-semibold text-foreground">
                  {pending.mode === "copy" ? "Copiando…" : "Movendo…"}
                </Text>
              </View>
            ) : (
              <GlassButton
                label="Colar aqui"
                prominent
                fullWidth
                onPress={onPaste}
              />
            )}
          </View>
        </View>
      </View>
    </BottomDock>
  );
}
