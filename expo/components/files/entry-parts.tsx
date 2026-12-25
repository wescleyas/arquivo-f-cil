// What a file or folder carries at its edge, in the list and in the grid alike: its menu or its selection mark.
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { AnchoredMenu } from "@/components/native/AnchoredMenu";
import { isZip, type Entry, type Pending } from "@/lib/files";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

export type EntryActions = {
  onDetails: (entry: Entry) => void;
  onRename: (entry: Entry) => void;
  onChoose: (entry: Entry, mode: Pending["mode"]) => void;
  onDelete: (entry: Entry) => void;
  /** Offered for zip files only. */
  onExtract: (entry: Entry) => void;
};

/** The three dots of an item, opening what can be done with it. */
export function EntryMenu({ entry, onDetails, onRename, onChoose, onDelete, onExtract }: EntryActions & { entry: Entry }) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ações de ${entry.name}`}
      onPress={() => setOpen(true)}
      className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
    >
      <SymbolView {...symbolProps("ellipsis")} size={20} tintColor={colors.mutedForeground} />
      <AnchoredMenu
        open={open}
        onClose={() => setOpen(false)}
        items={[
          ...(!entry.isFolder && isZip(entry.name)
            ? [{ label: "Extrair aqui", icon: "archivebox" as const, onPress: () => onExtract(entry) }]
            : []),
          { label: "Renomear", icon: "pencil", onPress: () => onRename(entry) },
          { label: "Copiar", icon: "doc.on.doc", onPress: () => onChoose(entry, "copy") },
          { label: "Mover", icon: "folder", onPress: () => onChoose(entry, "move") },
          { label: "Detalhes", icon: "info.circle", onPress: () => onDetails(entry) },
          { label: "Excluir", icon: "trash", destructive: true, onPress: () => onDelete(entry) },
        ]}
      />
    </Pressable>
  );
}

/** The small round mark of the selection: an empty ring, filled with a tick once the item is chosen. */
export function SelectMark({ selected }: { selected: boolean }) {
  const colors = useThemeColors();
  return (
    <View
      style={{
        width: 24,
        height: 24,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: selected ? colors.primary : undefined,
        borderWidth: selected ? 0 : 1.5,
        borderColor: `${colors.mutedForeground}80`,
      }}
    >
      {selected ? <SymbolView {...symbolProps("checkmark")} size={15} tintColor={colors.primaryForeground} /> : null}
    </View>
  );
}
