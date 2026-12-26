// The small pieces every list and grid of folders and files is built from.
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";

import { READABLE_WIDTH, readable } from "@/lib/layout";
import type { symbolProps } from "@/lib/symbols";
import { breakable } from "@/lib/files";
import { hairline, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { Preview, type PreviewSource } from "./Preview";

type Symbol = ReturnType<typeof symbolProps>;

type IconTileProps = { symbol: Symbol; tint: string; size?: number; preview?: PreviewSource };

/** The rounded square that carries an item's icon, washed in the item's own hue; a photo or video covers it with its picture. */
export function IconTile({ symbol, tint, size = 40, preview }: IconTileProps) {
  return (
    <View
      className="items-center justify-center overflow-hidden rounded-control"
      style={{ width: size, height: size, backgroundColor: `${tint}24` }}
    >
      <Preview source={preview}>
        <SymbolView {...symbol} size={Math.round(size * 0.55)} tintColor={tint} />
      </Preview>
    </View>
  );
}

/** The height of the top of a tile, where the item's icon or its own picture goes. */
const TILE_PICTURE_HEIGHT = 88;

/** What a fitted tile keeps under its picture: one line of name and one of detail, with the tile's inset around them. */
const TILE_TEXT_HEIGHT = 68;

/** The hairline between two rows, starting where the row's text starts. */
export function RowDivider() {
  return (
    <View style={readable}>
      <View className="h-hairline bg-border" style={{ marginLeft: 72 }} />
    </View>
  );
}

/** The space between two lines of the grid. */
export function GridGap() {
  return <View style={{ height: space.item }} />;
}

export function SectionTitle({ children, trailing, tight }: { children: ReactNode; trailing?: ReactNode; tight?: boolean }) {
  return (
    <View style={readable} className={cn("flex-row items-center pl-margin pr-stack", tight ? "pb-inline pt-stack" : "pb-item pt-group")}>
      <Text accessibilityRole="header" className="flex-1 text-[22px] font-bold text-foreground">
        {children}
      </Text>
      {trailing}
    </View>
  );
}

/** The width of one tile when the screen shows two columns. */
export function useTileWidth(): number {
  const { width } = useWindowDimensions();
  return (Math.min(width, READABLE_WIDTH) - space.margin * 2 - space.item) / 2;
}

export type ItemProps = {
  symbol: Symbol;
  tint: string;
  title: string;
  /** The item's own picture, for a photo or a video. */
  preview?: PreviewSource;
  subtitle?: string | null;
  /** A short fact at the end of a row, such as a date; the grid leaves it out. */
  meta?: string | null;
  /** A smaller fact under it, such as the time of that date. */
  metaNote?: string | null;
  /** What sits at the item's edge: its menu, its selection mark or an arrow. */
  trailing?: ReactNode;
  label: string;
  selected?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  /** The height the item is given when a screen fits its items to the space it has; the item's own otherwise. */
  fit?: number;
};

/** One item as a line of a list. */
export function ItemRow({ symbol, tint, title, preview, subtitle, meta, metaNote, trailing, label, selected, onPress, onLongPress, fit }: ItemProps) {
  return (
    <View style={readable} className={cn("flex-row items-center pl-item pr-stack", selected && "bg-primary/10")}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={selected === undefined ? undefined : { selected }}
        onPress={onPress}
        onLongPress={onLongPress}
        // A press lights the row itself, the way the phone's own lists answer a touch.
        className={cn("flex-1 flex-row items-center gap-item rounded-control py-stack pl-stack pr-inline", selected ? "active:opacity-70" : "active:bg-secondary")}
        style={{ minHeight: fit ?? 64 }}
      >
        <IconTile symbol={symbol} tint={tint} preview={preview} />
        <View className="flex-1">
          {/* The whole name, on as many lines as it needs: a row grows instead of cutting it. */}
          <Text className="text-[16px] font-semibold leading-[21px] text-foreground">
            {breakable(title)}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {meta ? (
          <View className="items-end">
            <Text className="text-[14px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {meta}
            </Text>
            {metaNote ? (
              <Text className="text-[12px] leading-[16px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {metaNote}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Pressable>
      <View className="min-h-[44px] min-w-[44px] items-center justify-center">{trailing}</View>
    </View>
  );
}

/** One item as a tile of the two-column grid. */
export function ItemTile({ symbol, tint, title, preview, subtitle, trailing, label, selected, onPress, onLongPress, fit }: ItemProps) {
  const colors = useThemeColors();
  const width = useTileWidth();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={{ width, height: fit, borderWidth: hairline, borderColor: selected ? colors.primary : colors.border }}
      className={cn("overflow-hidden rounded-card active:opacity-80", selected ? "bg-primary/10" : "bg-card")}
    >
      {/* Every tile leads with a wash of the item's hue: its icon on it, or its own picture edge to edge. */}
      <View
        className="items-center justify-center"
        style={{ height: fit ? Math.max(44, fit - TILE_TEXT_HEIGHT) : TILE_PICTURE_HEIGHT, backgroundColor: `${tint}24` }}
      >
        <Preview source={preview}>
          <SymbolView {...symbol} size={34} tintColor={tint} />
        </Preview>
        <View className="absolute right-0 top-0 min-h-[44px] min-w-[44px] items-center justify-center">
          {/* On a picture the menu needs a ground of its own to stay readable. */}
          {preview ? <View className="absolute h-[30px] w-[30px] rounded-full bg-card/85" /> : null}
          {trailing}
        </View>
      </View>
      <View className="p-item">
        <Text
          numberOfLines={fit ? 1 : undefined}
          className={cn("text-[15px] font-semibold leading-[20px] text-foreground", !fit && "min-h-[40px]")}
        >
          {breakable(title)}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} className="mt-inline text-[13px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
