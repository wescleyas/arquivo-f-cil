// What a folder holds, read again whenever something in the app changes a folder.
import { useEffect, useState } from "react";

import { readFolder } from "./device-files";
import { keepKnown, type Entry } from "./files";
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
    let live = true;
    readFolder(uri)
      .then((read) => {
        // What did not change keeps the objects the screen already drew, so only the difference is drawn.
        const entries = keepKnown(remembered.get(uri), read);
        remember(uri, entries);
        if (live) setState((current) => (current.status === "ready" && current.entries === entries ? current : { status: "ready", entries }));
      })
      .catch(() => {
        remembered.delete(uri);
        if (live) setState({ status: "error" });
      });
    return () => {
      live = false;
    };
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
