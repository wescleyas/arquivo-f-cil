import { SymbolView } from "expo-symbols";
import { Pressable, View } from "react-native";

import { Input } from "@/components/ui/Input";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Props = { value: string; placeholder: string; onChange: (text: string) => void; onClose: () => void };

/** The field a folder shows while it is being searched, with the way out of the search beside it. */
export function SearchBar({ value, placeholder, onChange, onClose }: Props) {
  const colors = useThemeColors();
  return (
    <View style={readable} className="flex-row items-center gap-inline pb-stack pl-margin pr-stack pt-inline">
      <Input
        autoFocus
        accessibilityLabel="Buscar por nome"
        placeholder={placeholder}
        value={value}
        onChangeText={onChange}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        className="min-h-[46px] flex-1 rounded-full text-[17px]"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fechar a busca"
        onPress={onClose}
        className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("xmark")} size={20} tintColor={colors.primary} />
      </Pressable>
    </View>
  );
}
