// What a folder screen lists, read again whenever something in the app changes a folder or the way folders are listed.
import { useEffect, useState } from "react";

import { readSource } from "./device-files";
import { keepKnown, sourceKey, type Entry, type Source } from "./files";
import { useListing } from "./listing";
import { useFoldersVersion } from "./pending";

export type FolderState = { status: "loading" } | { status: "ready"; entries: Entry[] } | { status: "error" };

// The last reading of the folders visited lately: going back into one shows it at once while it is read again.
const remembered = new Map<string, Entry[]>();
const REMEMBERED_FOLDERS = 40;

function remember(key: string, entries: Entry[]) {
  remembered.delete(key);
  remembered.set(key, entries);
  const oldest = remembered.keys().next();
  if (remembered.size > REMEMBERED_FOLDERS && !oldest.done) remembered.delete(oldest.value);
}

export function useFolderEntries(source: Source) {
  const listing = useListing();
  const { uri, collection, query } = source;
  const key = `${sourceKey(source)}|${listing.order}|${listing.hidden ? 1 : 0}`;
  const [state, setState] = useState<{ key: string; value: FolderState }>(() => ({ key, value: { status: "loading" } }));
  const [attempt, setAttempt] = useState(0);
  const version = useFoldersVersion();

  useEffect(() => {
    let live = true;
    const set = (value: FolderState) => {
      if (live) setState((current) => (current.key === key && current.value.status === "ready" && value.status === "ready" && current.value.entries === value.entries ? current : { key, value }));
    };
    readSource({ uri, collection, query }, listing)
      .then((read) => {
        // What did not change keeps the objects the screen already drew, so only the difference is drawn.
        const entries = keepKnown(remembered.get(key), read);
        remember(key, entries);
        set({ status: "ready", entries });
      })
      .catch(() => {
        remembered.delete(key);
        set({ status: "error" });
      });
    return () => {
      live = false;
    };
  }, [uri, collection, query, key, listing, attempt, version]);

  // Another folder, search or order shows what is remembered of it, or the wait, never the list before.
  const known = remembered.get(key);
  const shown: FolderState = state.key === key && (state.value.status !== "loading" || !known) ? state.value : known ? { status: "ready", entries: known } : { status: "loading" };

  return {
    state: shown,
    entries: shown.status === "ready" ? shown.entries : [],
    retry: () => {
      setState({ key, value: { status: "loading" } });
      setAttempt((value) => value + 1);
    },
  };
}
