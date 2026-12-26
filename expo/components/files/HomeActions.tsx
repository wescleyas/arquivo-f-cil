import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";

import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { hairline, useThemeColors } from "@/lib/theme";

type Props = { onSearch: () => void; onRecent: () => void; onTrash: () => void; onTools: () => void };

/** The ways into the memory that are not a folder: searching it, what changed last, what was deleted and the cleaning tools. */
export function HomeActions({ onSearch, onRecent, onTrash, onTools }: Props) {
  const colors = useThemeColors();
  const actions = [
    { label: "Buscar", hint: "Buscar na memória toda", symbol: symbolProps("magnifyingglass"), onPress: onSearch },
    { label: "Recentes", hint: "Ver os arquivos recentes", symbol: symbolProps("clock"), onPress: onRecent },
    { label: "Lixeira", hint: "Abrir a lixeira", symbol: symbolProps("trash"), onPress: onTrash },
    { label: "Utilitário", hint: "Abrir as ferramentas de limpeza", symbol: symbolProps("wrench"), onPress: onTools },
  ];
  return (
    // Four in one line, sharing the whole width: each keeps its icon over its name so the names stay whole.
    <View style={readable} className="flex-row gap-stack px-margin pt-item">
      {actions.map((action) => (
        <Pressable
          key={action.label}
          accessibilityRole="button"
          accessibilityLabel={action.hint}
          onPress={action.onPress}
          className="min-h-[56px] flex-1 items-center justify-center gap-[2px] rounded-control bg-card px-inline py-inline active:bg-secondary"
          style={{ borderWidth: hairline, borderColor: colors.border, minWidth: 0 }}
        >
          <SymbolView {...action.symbol} size={20} tintColor={colors.primary} />
          <Text numberOfLines={1} className="text-[13px] font-semibold text-foreground">
            {action.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
