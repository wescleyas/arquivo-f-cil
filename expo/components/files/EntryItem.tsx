import { memo, useMemo } from "react";

import { kindSymbols } from "@/lib/file-symbols";
import { formatBytes, kindOf, shortDate, shortTime, spreadLabel, statsLabel, type Entry } from "@/lib/files";
import { useKindColors } from "@/lib/theme";
import { useFolderStats } from "@/lib/use-folder-stats";
import type { ViewMode } from "@/lib/view-mode";

import { EntryMenu, SelectMark, type EntryActions } from "./entry-parts";
import { ItemRow, ItemTile } from "./rows";

type Props = EntryActions & {
  entry: Entry;
  mode: ViewMode;
  /** Whether items are being selected, and whether this one is among them. */
  selecting: boolean;
  selected: boolean;
  /** Whether the list brings files from many folders, so each one says the folder it sits in. */
  spread?: boolean;
  onPress: (entry: Entry) => void;
  onSelect: (entry: Entry) => void;
};

const held = () => {};

/**
 * A file or folder inside a folder, as a line or as a tile, with its size or number of items, date and actions. Drawn again only
 * when something about it changes, so a long folder scrolls and selects without redrawing every item.
 */
export const EntryItem = memo(function EntryItem({ entry, mode, selecting, selected, spread, onPress, onSelect, ...actions }: Props) {
  const kindColors = useKindColors();
  const details = useMemo(() => {
    try {
      return entry.details?.();
    } catch {
      return undefined;
    }
  }, [entry]);
  const kind = kindOf(entry.name, entry.isFolder);
  const preview = useMemo(() => (entry.preview ? { uri: entry.preview, video: kind === "video" } : undefined), [entry.preview, kind]);
  // A folder says the space it takes and how many items it holds; a file, its size.
  const stats = useFolderStats(entry.isFolder ? entry.uri : null, true);
  const figure = entry.isFolder ? (stats === undefined ? "Calculando…" : stats ? statsLabel(stats) : null) : details ? formatBytes(details.size) : null;
  const size = spread ? spreadLabel(figure, entry.uri) : figure;
  const shared = {
    symbol: kindSymbols[kind],
    tint: kindColors[kind],
    title: entry.name,
    preview,
    label: selecting ? `Selecionar ${entry.name}` : `Abrir ${entry.name}`,
    selected: selecting ? selected : undefined,
    onPress: () => (selecting ? onSelect(entry) : onPress(entry)),
    // Holding an item starts the selection with it. While selecting, holding still counts as holding: without a long press
    // of its own, lifting the finger would be read as a tap and take the item straight out of the selection it just started.
    onLongPress: selecting ? held : () => onSelect(entry),
    trailing: selecting ? <SelectMark selected={selected} /> : <EntryMenu entry={entry} {...actions} />,
  };
  if (mode === "grid") return <ItemTile {...shared} subtitle={size} />;
  const when = details?.modified;
  return <ItemRow {...shared} subtitle={size} meta={when ? shortDate(when) : null} metaNote={when ? shortTime(when) : null} />;
});
