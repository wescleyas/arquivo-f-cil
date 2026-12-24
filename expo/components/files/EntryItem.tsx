import { useMemo } from "react";

import { kindSymbols } from "@/lib/file-symbols";
import { formatBytes, kindOf, shortDate, type Entry } from "@/lib/files";
import { useKindColors } from "@/lib/theme";
import type { ViewMode } from "@/lib/view-mode";

import { EntryMenu, SelectMark, type EntryActions } from "./entry-parts";
import { ItemRow, ItemTile } from "./rows";

type Props = EntryActions & {
  entry: Entry;
  mode: ViewMode;
  /** Whether items are being selected, and whether this one is among them. */
  selecting: boolean;
  selected: boolean;
  onPress: (entry: Entry) => void;
  onSelect: (entry: Entry) => void;
};

/** A file or folder inside a folder, as a line or as a tile, with its size, date and actions. */
export function EntryItem({ entry, mode, selecting, selected, onPress, onSelect, ...actions }: Props) {
  const kindColors = useKindColors();
  const details = useMemo(() => {
    try {
      return entry.details?.();
    } catch {
      return undefined;
    }
  }, [entry]);
  const kind = kindOf(entry.name, entry.isFolder);
  const size = details ? formatBytes(details.size) : null;
  const shared = {
    symbol: kindSymbols[kind],
    tint: kindColors[kind],
    title: entry.name,
    label: selecting ? `Selecionar ${entry.name}` : `Abrir ${entry.name}`,
    selected: selecting ? selected : undefined,
    onPress: () => (selecting ? onSelect(entry) : onPress(entry)),
    // Holding an item starts the selection with it.
    onLongPress: selecting ? undefined : () => onSelect(entry),
    trailing: selecting ? <SelectMark selected={selected} /> : <EntryMenu entry={entry} {...actions} />,
  };
  if (mode === "grid") return <ItemTile {...shared} subtitle={entry.isFolder ? "Pasta" : size} />;
  return <ItemRow {...shared} subtitle={size} meta={details?.modified ? shortDate(details.modified) : null} />;
}
