import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { placeKind, placeSymbol } from "@/lib/file-symbols";
import type { Place } from "@/lib/files";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useKindColors, useThemeColors } from "@/lib/theme";
import { toggleViewMode, viewToggle, type ViewMode } from "@/lib/view-mode";

import { ItemRow, ItemTile, RowDivider, SectionTitle } from "./rows";

type Props = { places: Place[]; mode: ViewMode; onOpen: (place: Place) => void };

/** The shortcuts to the folders every phone has, as a list or as a grid of two columns. */
export function PhonePlaces({ places, mode, onOpen }: Props) {
  const colors = useThemeColors();
  const kindColors = useKindColors();
  if (places.length === 0) return null;
  const toggle = viewToggle(mode);
  const items = places.map((place) => ({
    key: place.key,
    symbol: placeSymbol(place.key),
    tint: kindColors[placeKind(place.key)],
    title: place.label,
    label: `Abrir ${place.label}`,
    onPress: () => onOpen(place),
  }));
  return (
    <>
      <SectionTitle
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={toggle.label}
            onPress={toggleViewMode}
            className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
          >
            <SymbolView {...symbolProps(toggle.icon)} size={22} tintColor={colors.primary} />
          </Pressable>
        }
      >
        Pastas
      </SectionTitle>
      {mode === "grid" ? (
        <View style={readable} className="flex-row flex-wrap gap-item px-margin">
          {items.map(({ key, ...item }) => (
            <ItemTile key={key} {...item} subtitle="Pasta" />
          ))}
        </View>
      ) : (
        items.map(({ key, ...item }, index) => (
          <View key={key}>
            {index > 0 ? <RowDivider /> : null}
            <ItemRow
              {...item}
              trailing={<SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />}
            />
          </View>
        ))
      )}
    </>
  );
}
