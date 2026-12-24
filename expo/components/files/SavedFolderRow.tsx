import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";

import { folderSymbol } from "@/lib/file-symbols";
import type { SavedFolder } from "@/lib/files";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

import { IconTile } from "./rows";

type Props = { folder: SavedFolder; onOpen: (folder: SavedFolder) => void; onRemove: (folder: SavedFolder) => void };

/** A folder allowed one by one, with the button that takes it off the list. */
export function SavedFolderRow({ folder, onOpen, onRemove }: Props) {
  const colors = useThemeColors();
  return (
    <View style={readable} className="flex-row items-center pl-margin pr-stack">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Abrir ${folder.name}`}
        onPress={() => onOpen(folder)}
        className="min-h-[64px] flex-1 flex-row items-center gap-item active:opacity-60"
      >
        <IconTile symbol={folderSymbol} tint={colors.primary} />
        <View className="flex-1">
          <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
            {folder.name}
          </Text>
          <Text numberOfLines={1} className="text-[15px] text-muted-foreground">
            {folder.removable ? "No pendrive" : "No celular"}
          </Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Tirar ${folder.name} da lista`}
        onPress={() => onRemove(folder)}
        className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("xmark")} size={18} tintColor={colors.mutedForeground} />
      </Pressable>
    </View>
  );
}
