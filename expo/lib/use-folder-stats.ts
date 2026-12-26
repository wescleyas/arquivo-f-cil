// What a folder holds, measured after its row is drawn and kept, so a folder seen again shows its figures at once.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

import { folderStats } from "./device-files";
import type { FolderStats } from "./files";
import { useListing } from "./listing";
import { useFoldersVersion } from "./pending";

const known = new Map<string, FolderStats>();
const KNOWN_FOLDERS = 600;

// The sizes take long to measure, so the last ones are kept between visits: the home screen opens with its
// figures in place and corrects them once the folders are measured again.
const STORE_KEY = "arquivo-facil/pastas-medidas";
const STORED_FOLDERS = 30;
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
      .filter(([key, stats]) => key.startsWith("deep:") && stats.size != null)
      .slice(-STORED_FOLDERS)
      .map(([key, stats]) => [key, stats.items, stats.size]);
    AsyncStorage.setItem(STORE_KEY, JSON.stringify(stored)).catch(() => {
      // The figures still hold until the app closes.
    });
  }, 800);
}

/**
 * A folder's number of items and, when `deep`, the space everything inside it takes. Undefined while it is being
 * measured for the first time, null when the folder cannot be read. Measured again whenever the app changes a folder.
 */
export function useFolderStats(uri: string | null, deep = false): FolderStats | null | undefined {
  const version = useFoldersVersion();
  const { hidden } = useListing();
  // With the hidden items showing a folder counts them too, so its figures are kept apart.
  const key = uri ? `${deep ? "deep" : "items"}${hidden ? "+" : ""}:${uri}` : null;
  const [state, setState] = useState<{ key: string | null; stats: FolderStats | null | undefined }>({ key, stats: undefined });

  const [, redraw] = useState(0);

  // The sizes kept from the last visit show while the folder is measured again.
  useEffect(() => {
    if (!deep || !key || known.has(key)) return;
    let live = true;
    void restore().then(() => {
      if (live && known.has(key)) redraw((value) => value + 1);
    });
    return () => {
      live = false;
    };
  }, [deep, key]);

  useEffect(() => {
    if (!uri || !key) return;
    let live = true;
    (deep ? restore() : Promise.resolve())
      .then(() => folderStats(uri, deep, hidden))
      .then((stats) => {
        if (stats) {
          if (known.size >= KNOWN_FOLDERS) known.clear();
          known.set(key, stats);
          if (deep) save();
        } else known.delete(key);
        if (live) setState({ key, stats });
      })
      .catch(() => {
        if (live) setState({ key, stats: null });
      });
    return () => {
      live = false;
    };
  }, [uri, key, deep, hidden, version]);

  if (!key) return null;
  return state.key === key && state.stats !== undefined ? state.stats : known.get(key);
}
