// The small pieces every list and grid of folders and files is built from.
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";

import { READABLE_WIDTH, readable } from "@/lib/layout";
import type { symbolProps } from "@/lib/symbols";
import { hairline, space, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Symbol = ReturnType<typeof symbolProps>;

/** The rounded square that carries an item's icon, washed in the item's own hue. */
export function IconTile({ symbol, tint, size = 40 }: { symbol: Symbol; tint: string; size?: number }) {
  return (
    <View
      className="items-center justify-center rounded-control"
      style={{ width: size, height: size, backgroundColor: `${tint}24` }}
    >
      <SymbolView {...symbol} size={Math.round(size * 0.55)} tintColor={tint} />
    </View>
  );
}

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

export function SectionTitle({ children, trailing }: { children: ReactNode; trailing?: ReactNode }) {
  return (
    <View style={readable} className="flex-row items-center pb-item pl-margin pr-stack pt-group">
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
  subtitle?: string | null;
  /** A short fact at the end of a row, such as a date; the grid leaves it out. */
  meta?: string | null;
  /** What sits at the item's edge: its menu, its selection mark or an arrow. */
  trailing?: ReactNode;
  label: string;
  selected?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
};

/** One item as a line of a list. */
export function ItemRow({ symbol, tint, title, subtitle, meta, trailing, label, selected, onPress, onLongPress }: ItemProps) {
  return (
    <View style={readable} className={cn("flex-row items-center pl-margin pr-stack", selected && "bg-primary/10")}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={selected === undefined ? undefined : { selected }}
        onPress={onPress}
        onLongPress={onLongPress}
        className="min-h-[64px] flex-1 flex-row items-center gap-item active:opacity-60"
      >
        <IconTile symbol={symbol} tint={tint} />
        <View className="flex-1">
          <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {meta ? (
          <Text className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
            {meta}
          </Text>
        ) : null}
      </Pressable>
      <View className="min-h-[44px] min-w-[44px] items-center justify-center">{trailing}</View>
    </View>
  );
}

/** One item as a tile of the two-column grid. */
export function ItemTile({ symbol, tint, title, subtitle, trailing, label, selected, onPress, onLongPress }: ItemProps) {
  const colors = useThemeColors();
  const width = useTileWidth();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={{ width, borderWidth: hairline, borderColor: selected ? colors.primary : colors.border }}
      className={cn("rounded-card p-item active:opacity-70", selected ? "bg-primary/10" : "bg-card")}
    >
      <View className="flex-row items-start justify-between">
        <IconTile symbol={symbol} tint={tint} size={48} />
        <View style={{ marginTop: -8, marginRight: -8 }} className="min-h-[44px] min-w-[44px] items-center justify-center">
          {trailing}
        </View>
      </View>
      <Text numberOfLines={2} className="mt-item min-h-[40px] text-[15px] font-semibold leading-[20px] text-foreground">
        {title}
      </Text>
      {subtitle ? (
        <Text numberOfLines={1} className="mt-inline text-[13px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {subtitle}
        </Text>
      ) : null}
    </Pressable>
  );
}
