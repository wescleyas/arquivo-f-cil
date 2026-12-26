import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";

import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { hairline, useThemeColors } from "@/lib/theme";

type Props = { onSearch: () => void; onRecent: () => void; onTrash: () => void };

/** The three ways into the memory that are not a folder: searching it, what changed last and what was deleted. */
export function HomeActions({ onSearch, onRecent, onTrash }: Props) {
  const colors = useThemeColors();
  const actions = [
    { label: "Buscar", hint: "Buscar na memória toda", symbol: symbolProps("magnifyingglass"), onPress: onSearch },
    { label: "Recentes", hint: "Ver os arquivos recentes", symbol: symbolProps("clock"), onPress: onRecent },
    { label: "Lixeira", hint: "Abrir a lixeira", symbol: symbolProps("trash"), onPress: onTrash },
  ];
  return (
    <View style={readable} className="flex-row gap-stack px-margin pt-item">
      {actions.map((action) => (
        <Pressable
          key={action.label}
          accessibilityRole="button"
          accessibilityLabel={action.hint}
          onPress={action.onPress}
          className="min-h-[46px] flex-1 flex-row items-center justify-center gap-inline rounded-full bg-card px-inline active:opacity-70"
          style={{ borderWidth: hairline, borderColor: colors.border }}
        >
          <SymbolView {...action.symbol} size={17} tintColor={colors.primary} />
          <Text numberOfLines={1} className="text-[14px] font-semibold text-foreground">
            {action.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
