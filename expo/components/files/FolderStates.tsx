// What a folder screen shows in place of its list: while reading, when reading failed and when it is empty.
import { Pressable, Text, View } from "react-native";

import { readable } from "@/lib/layout";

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

const emptyLines = {
  folder: "Esta pasta está vazia. Crie uma pasta pelo menu no alto ou traga arquivos de outro lugar.",
  search: "Nada encontrado com esse nome aqui nem nas pastas de dentro.",
  gathered: "Nenhum arquivo deste tipo foi encontrado no celular.",
  recent: "Os últimos arquivos recebidos ou alterados no celular aparecem aqui.",
};

export function FolderEmpty({ kind = "folder" }: { kind?: keyof typeof emptyLines }) {
  return (
    <View style={readable} className="px-margin pt-group">
      <Text className="text-[15px] leading-[21px] text-muted-foreground">
        {emptyLines[kind]}
      </Text>
    </View>
  );
}
