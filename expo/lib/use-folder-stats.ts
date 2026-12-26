// What a folder holds, measured after its row is drawn and kept, so a folder seen again shows its figures at once.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";

import { folderStats, gatheredStats } from "./device-files";
import type { Collection, FolderStats } from "./files";
import { useListing } from "./listing";
import { folderChangedSince, useFoldersVersion } from "./pending";

const known = new Map<string, FolderStats>();
const KNOWN_FOLDERS = 1500;

// When each folder was last measured, by the count of changes the app had made: a folder measured since the last
// change is not measured again each time its row scrolls back into view.
const measuredAt = new Map<string, number>();

// The sizes take long to measure, so the last ones are kept between visits: a screen opens with its figures in
// place and corrects them once the folders are measured again.
const STORE_KEY = "arquivo-facil/pastas-medidas";
const STORED_FOLDERS = 400;
let restored: Promise<void> | null = null;
let saving: ReturnType<typeof setTimeout> | null = null;

function restore(): Promise<void> {
  restored ??= AsyncStorage.getItem(STORE_KEY)
    .then((saved) => {
      const stored: unknown = saved ? JSON.parse(saved) : null;
      if (!Array.isArray(stored)) return;
      for (const item of stored) {
        if (!Array.isArray(item)) continue;
        const [key, items, size] = item as unknown[];
        if (typeof key === "string" && typeof items === "number" && typeof size === "number" && !known.has(key)) {
          known.set(key, { items, size });
        }
      }
    })
    .catch(() => {
      // The folders are simply measured again.
    });
  return restored;
}

function save() {
  if (saving) clearTimeout(saving);
  saving = setTimeout(() => {
    saving = null;
    const stored = [...known.entries()]
      .filter(([key, stats]) => !key.startsWith("items") && stats.size != null)
      .slice(-STORED_FOLDERS)
      .map(([key, stats]) => [key, stats.items, stats.size]);
    AsyncStorage.setItem(STORE_KEY, JSON.stringify(stored)).catch(() => {
      // The figures still hold until the app closes.
    });
  }, 800);
}

/**
 * Figures kept under a key: undefined while they are measured for the first time, null when they cannot be.
 * Measured again whenever the app changes something in or around `scope`, or anything at all when there is no
 * `scope`; `kept` figures also survive the app closing.
 */
function useMeasured(key: string | null, kept: boolean, scope: string | null, measure: () => Promise<FolderStats | null>): FolderStats | null | undefined {
  const version = useFoldersVersion();
  const [state, setState] = useState<{ key: string | null; stats: FolderStats | null | undefined }>({ key, stats: undefined });
  const [, redraw] = useState(0);
  const run = useRef(measure);
  run.current = measure;

  useEffect(() => {
    if (!key) return;
    let live = true;
    (kept ? restore() : Promise.resolve())
      .then(() => {
        // The figures kept from the last visit show while the folder is measured again.
        if (live && known.has(key)) redraw((value) => value + 1);
        const at = measuredAt.get(key);
        if (at !== undefined && known.has(key) && (scope ? !folderChangedSince(at, scope) : at === version)) {
          measuredAt.set(key, version);
          return known.get(key);
        }
        return run.current().then((stats) => {
          if (stats) {
            if (known.size >= KNOWN_FOLDERS) {
              known.clear();
              measuredAt.clear();
            }
            known.set(key, stats);
            measuredAt.set(key, version);
            if (kept) save();
          } else known.delete(key);
          return stats;
        });
      })
      .then((stats) => {
        if (live) setState({ key, stats: stats ?? null });
      })
      .catch(() => {
        if (live) setState({ key, stats: null });
      });
    return () => {
      live = false;
    };
  }, [key, kept, scope, version]);

  if (!key) return null;
  return state.key === key && state.stats !== undefined ? state.stats : known.get(key);
}

/**
 * A folder's number of items and, when `deep`, the space everything inside it takes. Undefined while it is being
 * measured for the first time, null when the folder cannot be read.
 */
export function useFolderStats(uri: string | null, deep = false): FolderStats | null | undefined {
  const { hidden } = useListing();
  // With the hidden items showing a folder counts them too, so its figures are kept apart.
  const key = uri ? `${deep ? "deep" : "items"}${hidden ? "+" : ""}:${uri}` : null;
  return useMeasured(key, deep, uri, () => (uri ? folderStats(uri, deep, hidden) : Promise.resolve(null)));
}

/** The space a gathering's files take and how many they are, wherever in the memory they sit. */
export function useGatheredStats(collection: Collection | null): FolderStats | null | undefined {
  const { hidden } = useListing();
  const key = collection ? `gathered${hidden ? "+" : ""}:${collection.key}` : null;
  return useMeasured(key, true, null, () => (collection ? gatheredStats(collection, hidden) : Promise.resolve(null)));
}
