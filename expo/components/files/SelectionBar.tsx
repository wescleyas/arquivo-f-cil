import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";

import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { hairline, useThemeColors } from "@/lib/theme";

import { BottomDock } from "./BottomDock";

/** The height the bar takes above the bottom edge, for the list and the toasts to clear it. */
export const SELECTION_BAR_HEIGHT = 64;

type Props = {
  count: number;
  onCopy: () => void;
  onMove: () => void;
  onRename: () => void;
  onDelete: () => void;
};

/** Shown while items are selected: what can be done with all of them at once. */
export function SelectionBar({ count, onCopy, onMove, onRename, onDelete }: Props) {
  const colors = useThemeColors();
  const actions = [
    { label: "Copiar", symbol: symbolProps("doc.on.doc"), onPress: onCopy, enabled: count > 0, tint: colors.foreground },
    { label: "Mover", symbol: symbolProps("folder", { android: "drive_file_move" }), onPress: onMove, enabled: count > 0, tint: colors.foreground },
    // A name belongs to one item, so renaming waits for a selection of exactly one.
    { label: "Renomear", symbol: symbolProps("pencil"), onPress: onRename, enabled: count === 1, tint: colors.foreground },
    { label: "Excluir", symbol: symbolProps("trash"), onPress: onDelete, enabled: count > 0, tint: colors.destructive },
  ];
  return (
    <BottomDock fadeEnd={0.3}>
      <View style={readable} className="px-margin">
        <View
          className="flex-row rounded-card bg-card px-stack"
          style={{ borderWidth: hairline, borderColor: colors.border, boxShadow: `0 8px 24px ${colors.foreground}1f` }}
        >
          {actions.map((action) => (
            <Pressable
              key={action.label}
              accessibilityRole="button"
              accessibilityLabel={`${action.label} os selecionados`}
              accessibilityState={{ disabled: !action.enabled }}
              disabled={!action.enabled}
              onPress={action.onPress}
              className="flex-1 items-center justify-center gap-inline active:opacity-60"
              style={{ minHeight: SELECTION_BAR_HEIGHT, opacity: action.enabled ? 1 : 0.35 }}
            >
              <SymbolView {...action.symbol} size={22} tintColor={action.tint} />
              <Text className="text-[13px] font-semibold" style={{ color: action.tint }}>
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </BottomDock>
  );
}
