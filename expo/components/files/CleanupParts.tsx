// The pieces the cleaning tools are drawn with: the filters, the line over each block of findings and the bar
// that sends the chosen items to the trash.
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { GlassButton } from "@/components/ui/GlassButton";
import { readable } from "@/lib/layout";
import { hairline, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { BottomDock } from "./BottomDock";

/** The height the bar takes above the bottom edge, for the list and the toasts to clear it. */
export const REMOVE_BAR_HEIGHT = 96;

type ChipsProps<T> = { label: string; options: readonly { label: string; value: T }[]; value: T; onChange: (value: T) => void };

/** One question with a few answers, of which one is always chosen. */
export function Chips<T extends number | string>({ label, options, value, onChange }: ChipsProps<T>) {
  const colors = useThemeColors();
  return (
    <View className="gap-stack">
      <Text className="text-[13px] font-semibold text-muted-foreground">{label}</Text>
      <View className="flex-row flex-wrap gap-stack">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.label}
              accessibilityRole="button"
              accessibilityLabel={`${label} ${option.label}`}
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              className={cn("min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-inset active:opacity-70", selected ? "bg-primary" : "bg-card")}
              style={{ borderWidth: hairline, borderColor: selected ? colors.primary : colors.border }}
            >
              <Text className={cn("text-[15px] font-semibold", selected ? "text-primary-foreground" : "text-foreground")} style={{ fontVariant: ["tabular-nums"] }}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** The line over a block of findings, with the one thing that can be done to the whole block. */
export function GroupHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={readable} className="flex-row items-center gap-item pl-margin pr-stack pt-item">
      <Text accessibilityRole="header" className="flex-1 text-[15px] font-bold text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {title}
      </Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} className="min-h-[44px] min-w-[44px] items-center justify-center px-stack active:opacity-60">
          <Text className="text-[15px] font-semibold text-primary">{action}</Text>
        </Pressable>
      ) : (
        <View className="min-h-[44px]" />
      )}
    </View>
  );
}

/** Shown under the findings: what the choice frees and the button that sends it to the trash. */
export function RemoveBar({ line, busy, enabled, onRemove }: { line: string; busy: boolean; enabled: boolean; onRemove: () => void }) {
  const colors = useThemeColors();
  return (
    <BottomDock fadeEnd={0.3}>
      <View style={readable} className="gap-stack px-margin">
        <Text numberOfLines={1} className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {line}
        </Text>
        {busy ? (
          <View className="min-h-[50px] flex-row items-center justify-center gap-stack rounded-full bg-secondary">
            <ActivityIndicator color={colors.primary} />
            <Text className="text-[17px] font-semibold text-foreground">Movendo para a lixeira…</Text>
          </View>
        ) : (
          <View style={{ opacity: enabled ? 1 : 0.4 }} pointerEvents={enabled ? "auto" : "none"}>
            <GlassButton label="Mover para a lixeira" prominent fullWidth onPress={onRemove} />
          </View>
        )}
      </View>
    </BottomDock>
  );
}
