import { SymbolView } from "expo-symbols";
import { memo } from "react";

import { placeKind, placeSymbol } from "@/lib/file-symbols";
import { statsLabel, type Collection } from "@/lib/files";
import { symbolProps } from "@/lib/symbols";
import { useKindColors, useThemeColors } from "@/lib/theme";
import { useGatheredStats } from "@/lib/use-folder-stats";
import type { ViewMode } from "@/lib/view-mode";

import { ItemRow, ItemTile } from "./rows";

type Props = { pin: Collection; mode: ViewMode; onOpen: (pin: Collection) => void };

/**
 * A gathering a folder leads with, such as the camera's photos inside Pictures: drawn among the folder's own
 * folders and exactly like them, with the space its files take and how many they are.
 */
export const PinItem = memo(function PinItem({ pin, mode, onOpen }: Props) {
  const colors = useThemeColors();
  const kindColors = useKindColors();
  const stats = useGatheredStats(pin);
  const item = {
    symbol: placeSymbol(pin.key),
    tint: kindColors[placeKind(pin.key)],
    title: pin.label,
    subtitle: stats === undefined ? "Calculando…" : stats ? statsLabel(stats) : null,
    label: `Abrir ${pin.label}`,
    onPress: () => onOpen(pin),
  };
  if (mode === "grid") return <ItemTile {...item} />;
  return <ItemRow {...item} trailing={<SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />} />;
});
