// The small pieces every list of folders and files is built from.
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { Text, View } from "react-native";

import { readable } from "@/lib/layout";
import type { symbolProps } from "@/lib/symbols";

/** The rounded square that carries a row's icon. */
export function IconTile({ symbol, tint }: { symbol: ReturnType<typeof symbolProps>; tint: string }) {
  return (
    <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-secondary">
      <SymbolView {...symbol} size={22} tintColor={tint} />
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

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <View style={readable} className="px-margin pb-item pt-group">
      <Text accessibilityRole="header" className="text-[22px] font-bold text-foreground">
        {children}
      </Text>
    </View>
  );
}
