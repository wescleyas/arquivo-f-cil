// What a folder holds, read again whenever something in the app changes a folder.
import { useEffect, useRef, useState } from "react";

import { listFolder } from "./device-files";
import type { Entry } from "./files";
import { useFoldersVersion } from "./pending";

export type FolderState = { status: "loading" } | { status: "ready"; entries: Entry[] } | { status: "error" };

export function useFolderEntries(uri: string) {
  const [state, setState] = useState<FolderState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const version = useFoldersVersion();
  const shown = useRef("");

  useEffect(() => {
    // The waiting rows are only for a first read; after a change the list is swapped in place.
    const key = `${uri}#${attempt}`;
    if (shown.current !== key) setState({ status: "loading" });
    shown.current = key;
    // The list is read after the screen has drawn its waiting rows.
    const timer = setTimeout(() => {
      try {
        setState({ status: "ready", entries: listFolder(uri) });
      } catch {
        setState({ status: "error" });
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [uri, attempt, version]);

  return {
    state,
    entries: state.status === "ready" ? state.entries : [],
    retry: () => setAttempt((value) => value + 1),
  };
}
