// What a folder screen shows in place of its list: while reading, when reading failed and when it is empty.
import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";

import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

export function FolderLoading() {
  return (
    <View style={readable} accessibilityLabel="Lendo a pasta">
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <View key={row} className="min-h-[64px] flex-row items-center gap-item px-margin">
          <View className="h-[40px] w-[40px] rounded-control bg-muted" />
          <View className="flex-1 gap-stack">
            <View
              className="h-[14px] rounded-full bg-muted"
              style={{ width: row % 2 ? "55%" : "72%" }}
            />
            <View className="h-[10px] w-[64px] rounded-full bg-muted" />
          </View>
        </View>
      ))}
    </View>
  );
}

export function FolderError({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={readable} className="gap-item px-margin pt-group">
      <Text className="text-[22px] font-bold text-foreground">
        Não foi possível ler esta pasta
      </Text>
      <Text className="text-[15px] leading-[21px] text-muted-foreground">
        O Android protege algumas pastas do sistema. Se não for o caso, a pasta pode ter sido
        apagada ou o acesso precisa ser permitido de novo na tela inicial.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        className="mt-stack min-h-[50px] items-center justify-center self-start rounded-full bg-primary px-margin active:opacity-80"
      >
        <Text className="text-[17px] font-semibold text-primary-foreground">
          Tentar de novo
        </Text>
      </Pressable>
    </View>
  );
}

type EmptyProps = {
  symbol: Parameters<typeof symbolProps>[0];
  title: string;
  line: string;
  /** The one thing that fills this place, when there is one. */
  action?: { label: string; onPress: () => void };
};

/** What a list shows when it has nothing to show: what this place is, said once, and the way to fill it. */
export function EmptyNote({ symbol, title, line, action }: EmptyProps) {
  const colors = useThemeColors();
  return (
    <View style={readable} className="items-center gap-stack px-group pt-pause">
      <View className="mb-stack h-[72px] w-[72px] items-center justify-center rounded-card bg-secondary">
        <SymbolView {...symbolProps(symbol)} size={32} tintColor={colors.mutedForeground} />
      </View>
      <Text accessibilityRole="header" className="text-center text-[20px] font-bold leading-[26px] text-foreground">
        {title}
      </Text>
      <Text className="text-center text-[15px] leading-[21px] text-muted-foreground">{line}</Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          className="mt-item min-h-[50px] items-center justify-center rounded-full bg-primary px-margin active:opacity-80"
        >
          <Text className="text-[17px] font-semibold text-primary-foreground">{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const empty = {
  folder: { symbol: "folder", title: "Pasta vazia", line: "Crie uma pasta aqui ou traga arquivos de outro lugar." },
  search: { symbol: "magnifyingglass", title: "Nada encontrado", line: "Nenhum nome parecido aqui nem nas pastas de dentro." },
  gathered: { symbol: "tray", title: "Nada por aqui", line: "Nenhum arquivo deste tipo foi encontrado no celular." },
  recent: { symbol: "clock", title: "Sem arquivos recentes", line: "Os últimos arquivos recebidos ou alterados no celular aparecem aqui." },
} as const;

export function FolderEmpty({ kind = "folder", onCreate }: { kind?: keyof typeof empty; onCreate?: () => void }) {
  return <EmptyNote {...empty[kind]} action={kind === "folder" && onCreate ? { label: "Nova pasta", onPress: onCreate } : undefined} />;
}
