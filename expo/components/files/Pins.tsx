import { SymbolView } from "expo-symbols";
import { View } from "react-native";

import { placeKind, placeSymbol } from "@/lib/file-symbols";
import type { Collection } from "@/lib/files";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { space, useKindColors, useThemeColors } from "@/lib/theme";
import type { ViewMode } from "@/lib/view-mode";

import { GridGap, ItemRow, ItemTile, RowDivider } from "./rows";

type Props = { pins: Collection[]; mode: ViewMode; onOpen: (pin: Collection) => void };

/** The gatherings a folder leads with, such as the camera's photos inside Pictures, drawn like the folder's own items. */
export function Pins({ pins, mode, onOpen }: Props) {
  const colors = useThemeColors();
  const kindColors = useKindColors();
  const item = (pin: Collection) => ({
    symbol: placeSymbol(pin.key),
    tint: kindColors[placeKind(pin.key)],
    title: pin.label,
    label: `Abrir ${pin.label}`,
    onPress: () => onOpen(pin),
  });
  if (mode === "grid") {
    return (
      <View>
        <View style={readable} className="flex-row flex-wrap gap-item px-margin">
          {pins.map((pin) => (
            <ItemTile key={pin.key} {...item(pin)} fit={132} />
          ))}
        </View>
        <GridGap />
      </View>
    );
  }
  return (
    <View style={{ paddingBottom: space.inline }}>
      {pins.map((pin) => (
        <View key={pin.key}>
          <ItemRow {...item(pin)} trailing={<SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />} />
          <RowDivider />
        </View>
      ))}
    </View>
  );
}
