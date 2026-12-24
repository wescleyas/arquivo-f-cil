import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";

import { placeSymbol } from "@/lib/file-symbols";
import { formatBytes, type Place } from "@/lib/files";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

import { IconTile, SectionTitle } from "./rows";

type Props = {
  places: Place[];
  space: { free: number; total: number } | null;
  /** The phone can show every folder, but the person has not allowed it yet. */
  needsAccess: boolean;
  onOpen: (place: Place) => void;
  onAllow: () => void;
};

/** The phone's own memory: its shortcuts once allowed, otherwise the request to allow it. */
export function PhonePlaces({ places, space, needsAccess, onOpen, onAllow }: Props) {
  const colors = useThemeColors();
  return (
    <>
      {places.length > 0 || needsAccess ? <SectionTitle>No celular</SectionTitle> : null}
      {places.map((place, index) => (
        <View key={place.key} style={readable} className="pl-margin pr-margin">
          {index > 0 ? <View className="h-hairline bg-border" style={{ marginLeft: 52 }} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Abrir ${place.label}`}
            onPress={() => onOpen(place)}
            className="min-h-[64px] flex-row items-center gap-item active:opacity-60"
          >
            <IconTile symbol={placeSymbol(place.key)} tint={colors.primary} />
            <View className="flex-1">
              <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
                {place.label}
              </Text>
              {place.key === "root" && space ? (
                <Text numberOfLines={1} className="text-[15px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {formatBytes(space.free)} livres de {formatBytes(space.total)}
                </Text>
              ) : null}
            </View>
            <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />
          </Pressable>
        </View>
      ))}
      {places.length === 0 && needsAccess ? (
        <View style={readable} className="gap-item px-margin">
          <Text className="text-[15px] leading-[21px] text-muted-foreground">
            Para mostrar todas as pastas da memória, o Android pede uma permissão. Na tela que abrir, ative a opção de
            acesso a todos os arquivos e volte para cá.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onAllow}
            className="min-h-[50px] items-center justify-center self-start rounded-full bg-primary/15 px-margin active:bg-primary/20"
          >
            <Text className="text-[17px] font-semibold text-primary">Ver as pastas do celular</Text>
          </Pressable>
        </View>
      ) : null}
    </>
  );
}
