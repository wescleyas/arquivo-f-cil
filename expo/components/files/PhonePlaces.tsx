import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { placeKind, placeSymbol } from "@/lib/file-symbols";
import { statsLabel, type FolderStats, type Place } from "@/lib/files";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { space, useKindColors, useThemeColors } from "@/lib/theme";
import { useFolderStats } from "@/lib/use-folder-stats";
import { toggleViewMode, viewKey, viewToggle, type ViewMode } from "@/lib/view-mode";

import { ItemRow, ItemTile, RowDivider, SectionTitle } from "./rows";

type Props = {
  places: Place[];
  mode: ViewMode;
  onOpen: (place: Place) => void;
  /** The figures of the shortcuts that gather files from the whole memory, by key; undefined while they are measured. */
  gathered?: Record<string, FolderStats | undefined>;
};

// The shortest and the tallest an item gets when the folders are fitted to the screen.
const ROW = { min: 48, max: 64 };
const TILE = { min: 96, max: 168 };
const END = space.item;

const clamp = (value: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, Math.floor(value)));

/** One shortcut, with the space its folder takes and how many items it holds. */
function PlaceItem({
  place,
  mode,
  fit,
  gathered,
  onOpen,
}: {
  place: Place;
  mode: ViewMode;
  fit: number;
  gathered?: FolderStats;
  onOpen: (place: Place) => void;
}) {
  const colors = useThemeColors();
  const kindColors = useKindColors();
  // A shortcut that gathers files says how many it gathers, not what its own folder holds.
  const own = useFolderStats(place.collection ? null : place.uri, true);
  const stats = place.collection ? gathered : own;
  const item = {
    symbol: placeSymbol(place.key),
    tint: kindColors[placeKind(place.key)],
    title: place.label,
    subtitle: stats === undefined ? "Calculando…" : stats ? statsLabel(stats) : null,
    label: `Abrir ${place.label}`,
    onPress: () => onOpen(place),
    fit,
  };
  if (mode === "grid") return <ItemTile {...item} />;
  return <ItemRow {...item} trailing={<SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />} />;
}

/**
 * The shortcuts to the folders every phone has, as a list or as a grid of two columns. They share the room the
 * screen has left, each as tall as fits, so the home screen is seen whole without scrolling.
 */
export function PhonePlaces({ places, mode, onOpen, gathered }: Props) {
  const colors = useThemeColors();
  const [room, setRoom] = useState<number | null>(null);
  if (places.length === 0) return null;
  const toggle = viewToggle(mode);
  const grid = mode === "grid";
  const lines = grid ? Math.ceil(places.length / 2) : places.length;
  const gaps = grid ? space.item * (lines - 1) : lines;
  const range = grid ? TILE : ROW;
  const fit = clamp(((room ?? 0) - END - gaps) / lines, range);
  return (
    <View className="flex-1">
      <SectionTitle
        tight
        trailing={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={toggle.label}
            onPress={() => toggleViewMode(viewKey("home"))}
            className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
          >
            <SymbolView {...symbolProps(toggle.icon)} size={22} tintColor={colors.primary} />
          </Pressable>
        }
      >
        Pastas
      </SectionTitle>
      <View
        className="flex-1"
        style={{ minHeight: range.min * lines + gaps + END, paddingBottom: END }}
        onLayout={(event) => setRoom(event.nativeEvent.layout.height)}
      >
        {room === null ? null : grid ? (
          <View style={readable} className="flex-row flex-wrap gap-item px-margin">
            {places.map((place) => (
              <PlaceItem key={place.key} place={place} mode={mode} fit={fit} gathered={gathered?.[place.key]} onOpen={onOpen} />
            ))}
          </View>
        ) : (
          places.map((place, index) => (
            <View key={place.key}>
              {index > 0 ? <RowDivider /> : null}
              <PlaceItem place={place} mode={mode} fit={fit} gathered={gathered?.[place.key]} onOpen={onOpen} />
            </View>
          ))
        )}
      </View>
    </View>
  );
}
