// What a folder holds, read again whenever something in the app changes a folder.
import { useEffect, useState } from "react";

import { listFolder } from "./device-files";
import type { Entry } from "./files";
import { useFoldersVersion } from "./pending";

export type FolderState = { status: "loading" } | { status: "ready"; entries: Entry[] } | { status: "error" };

// The last reading of the folders visited lately: going back into one shows it at once while it is read again.
const remembered = new Map<string, Entry[]>();
const REMEMBERED_FOLDERS = 40;

function remember(uri: string, entries: Entry[]) {
  remembered.delete(uri);
  remembered.set(uri, entries);
  const oldest = remembered.keys().next();
  if (remembered.size > REMEMBERED_FOLDERS && !oldest.done) remembered.delete(oldest.value);
}

export function useFolderEntries(uri: string) {
  const [state, setState] = useState<FolderState>(() => {
    const entries = remembered.get(uri);
    return entries ? { status: "ready", entries } : { status: "loading" };
  });
  const [attempt, setAttempt] = useState(0);
  const version = useFoldersVersion();

  useEffect(() => {
    // The folder is read after the screen has drawn what it already knows, or its waiting rows.
    const timer = setTimeout(() => {
      try {
        const entries = listFolder(uri);
        remember(uri, entries);
        setState({ status: "ready", entries });
      } catch {
        remembered.delete(uri);
        setState({ status: "error" });
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [uri, attempt, version]);

  return {
    state,
    entries: state.status === "ready" ? state.entries : [],
    retry: () => {
      setState({ status: "loading" });
      setAttempt((value) => value + 1);
    },
  };
}
