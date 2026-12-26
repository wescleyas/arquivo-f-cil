import { Stack, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ItemRow, RowDivider } from "@/components/files/rows";
import { cleanupReady, tools } from "@/lib/cleanup";
import { statsLabel } from "@/lib/files";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";
import { trashUri } from "@/lib/trash";
import { useFolderStats } from "@/lib/use-folder-stats";

/** The tools that free the phone's memory: each one finds what can go and lets the person decide. */
export default function ToolsScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const router = useRouter();
  // What waits in the trash still takes space: the last step of any cleaning is emptying it.
  const trash = useFolderStats(trashUri(), true);
  const arrow = <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />;
  return (
    <View className="flex-1 bg-background" style={{ paddingBottom: insets.bottom }}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "Utilitário",
          headerBackTitle: "Voltar",
          headerShadowVisible: false,
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.foreground },
          headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
        }}
      />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 24, paddingTop: space.stack }}>
        <View style={readable} className="px-margin pb-item">
          <Text className="text-[15px] leading-[21px] text-muted-foreground">
            {cleanupReady
              ? "Cada ferramenta procura o que pode sair e mostra tudo antes. O que você escolher vai para a lixeira, e o espaço é liberado quando ela é esvaziada."
              : "Instale a versão mais recente do aplicativo para usar as ferramentas de limpeza."}
          </Text>
        </View>
        {cleanupReady
          ? tools.map((tool) => (
              <View key={tool.key}>
                <ItemRow
                  symbol={symbolProps(tool.symbol)}
                  tint={colors.primary}
                  title={tool.title}
                  subtitle={tool.line}
                  label={`Abrir ${tool.title}`}
                  onPress={() => {
                    tick();
                    router.push({ pathname: "/cleanup", params: { tool: tool.key } });
                  }}
                  trailing={arrow}
                />
                <RowDivider />
              </View>
            ))
          : null}
        <ItemRow
          symbol={symbolProps("trash")}
          tint={colors.primary}
          title="Lixeira"
          subtitle={trash === undefined ? "Calculando…" : trash ? statsLabel(trash) : "Vazia"}
          label="Abrir a lixeira"
          onPress={() => {
            tick();
            router.push("/trash");
          }}
          trailing={arrow}
        />
      </ScrollView>
    </View>
  );
}
