import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { AnchoredMenu } from "@/components/native/AnchoredMenu";
import { kindSymbols } from "@/lib/file-symbols";
import { formatBytes, kindOf, shortDate, type Entry, type Pending } from "@/lib/files";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

import { IconTile } from "./rows";

type Props = {
  entry: Entry;
  onPress: (entry: Entry) => void;
  onChoose: (entry: Entry, mode: Pending["mode"]) => void;
  onDelete: (entry: Entry) => void;
};

/** A file or folder inside a folder, with its size, date and actions. */
export function EntryRow({ entry, onPress, onChoose, onDelete }: Props) {
  const colors = useThemeColors();
  const [menu, setMenu] = useState(false);
  const details = useMemo(() => {
    try {
      return entry.details?.();
    } catch {
      return undefined;
    }
  }, [entry]);
  const kind = kindOf(entry.name, entry.isFolder);
  return (
    <View style={readable} className="flex-row items-center pl-margin pr-stack">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Abrir ${entry.name}`}
        onPress={() => onPress(entry)}
        onLongPress={() => setMenu(true)}
        className="min-h-[64px] flex-1 flex-row items-center gap-item active:opacity-60"
      >
        <IconTile symbol={kindSymbols[kind]} tint={entry.isFolder ? colors.primary : colors.mutedForeground} />
        <View className="flex-1">
          <Text numberOfLines={1} className="text-[17px] font-semibold text-foreground">
            {entry.name}
          </Text>
          {details ? (
            <Text numberOfLines={1} className="text-[15px] text-muted-foreground">
              {formatBytes(details.size)}
            </Text>
          ) : null}
        </View>
        {!entry.isFolder && details?.modified ? (
          <Text
            className="text-[15px] text-muted-foreground"
            style={{ fontVariant: ["tabular-nums"] }}
          >
            {shortDate(details.modified)}
          </Text>
        ) : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ações de ${entry.name}`}
        onPress={() => setMenu(true)}
        className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("ellipsis")} size={20} tintColor={colors.mutedForeground} />
        <AnchoredMenu
          open={menu}
          onClose={() => setMenu(false)}
          items={[
            { label: "Copiar", icon: "doc.on.doc", onPress: () => onChoose(entry, "copy") },
            { label: "Mover", icon: "folder", onPress: () => onChoose(entry, "move") },
            { label: "Excluir", icon: "trash", destructive: true, onPress: () => onDelete(entry) },
          ]}
        />
      </Pressable>
    </View>
  );
}
