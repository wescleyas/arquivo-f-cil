// What the person chose to copy or move, kept while they walk to the destination folder, and a counter that tells
// every open folder screen to read its folder again after a change.
import { useSyncExternalStore } from "react";

import type { Pending } from "./files";

let state: { pending: Pending | null; version: number } = { pending: null, version: 0 };
const listeners = new Set<() => void>();

function publish(next: Partial<typeof state>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const setPending = (pending: Pending | null) => publish({ pending });
export const foldersChanged = () => publish({ version: state.version + 1 });
export const usePending = () => useSyncExternalStore(subscribe, () => state.pending, () => null);
export const useFoldersVersion = () => useSyncExternalStore(subscribe, () => state.version, () => 0);
