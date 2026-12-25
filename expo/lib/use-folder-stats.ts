// What a folder holds, measured after its row is drawn and kept, so a folder seen again shows its figures at once.
import { useEffect, useState } from "react";

import { folderStats } from "./device-files";
import type { FolderStats } from "./files";
import { useFoldersVersion } from "./pending";

const known = new Map<string, FolderStats>();
const KNOWN_FOLDERS = 600;

/**
 * A folder's number of items and, when `deep`, the space everything inside it takes. Undefined while it is being
 * measured for the first time, null when the folder cannot be read. Measured again whenever the app changes a folder.
 */
export function useFolderStats(uri: string | null, deep = false): FolderStats | null | undefined {
  const version = useFoldersVersion();
  const key = uri ? `${deep ? "deep" : "items"}:${uri}` : null;
  const [state, setState] = useState<{ key: string | null; stats: FolderStats | null | undefined }>({ key, stats: undefined });

  useEffect(() => {
    if (!uri || !key) return;
    let live = true;
    folderStats(uri, deep)
      .then((stats) => {
        if (stats) {
          if (known.size >= KNOWN_FOLDERS) known.clear();
          known.set(key, stats);
        } else known.delete(key);
        if (live) setState({ key, stats });
      })
      .catch(() => {
        if (live) setState({ key, stats: null });
      });
    return () => {
      live = false;
    };
  }, [uri, key, deep, version]);

  if (!key) return null;
  return state.key === key && state.stats !== undefined ? state.stats : known.get(key);
}
