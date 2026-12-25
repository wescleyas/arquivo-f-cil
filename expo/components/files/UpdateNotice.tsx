import * as Linking from "expo-linking";
import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";

import { useToast } from "@/components/ui/Toast";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { hairline, useThemeColors } from "@/lib/theme";
import type { Release } from "@/lib/updates";

type Props = { release: Release; onLater: () => void };

/** Tells that a newer version was published: what it is, the way to get it and the way to put it off. */
export function UpdateNotice({ release, onLater }: Props) {
  const colors = useThemeColors();
  const toast = useToast();
  const update = () => {
    tick();
    Linking.openURL(release.url).catch(() => toast.show({ message: "Não foi possível abrir o endereço da versão nova" }));
  };
  return (
    <View style={readable} className="px-margin pt-item">
      <View className="rounded-card bg-card p-item" style={{ borderWidth: hairline, borderColor: colors.border }}>
        <View className="flex-row items-center gap-item">
          <SymbolView {...symbolProps("square.and.arrow.down")} size={24} tintColor={colors.primary} />
          <View className="flex-1">
            <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
              Versão {release.version} disponível
            </Text>
            {release.notes ? (
              <Text numberOfLines={1} className="text-[15px] text-muted-foreground">
                {release.notes}
              </Text>
            ) : null}
          </View>
        </View>
        <View className="mt-stack flex-row justify-end gap-stack">
          <Pressable
            accessibilityRole="button"
            onPress={onLater}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full px-inset active:opacity-60"
          >
            <Text className="text-[15px] font-semibold text-primary">Depois</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={update}
            className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-primary px-margin active:opacity-80"
          >
            <Text className="text-[15px] font-bold text-primary-foreground">Atualizar</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
