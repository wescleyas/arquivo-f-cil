// What the person chose to copy or move, kept while they walk to the destination folder, and a counter that tells
// every open folder screen to read its folder again after a change.
import { useSyncExternalStore } from "react";

import { changedSince, type Change, type Pending } from "./files";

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
// What the last changes touched, so a folder far from them keeps the figures it already has.
const changes: Change[] = [];
const CHANGES_KEPT = 80;

/** Tells every screen the memory changed; `where` names the addresses touched, so only the folders around them are measured again. */
export const foldersChanged = (where?: string[]) => {
  changes.push({ version: state.version + 1, where: where ?? null });
  if (changes.length > CHANGES_KEPT) changes.shift();
  publish({ version: state.version + 1 });
};

/** Whether a folder measured at that count of changes needs measuring again. */
export const folderChangedSince = (since: number, folderUri: string) => changedSince(changes, since, state.version, folderUri);
export const usePending = () => useSyncExternalStore(subscribe, () => state.pending, () => null);
export const useFoldersVersion = () => useSyncExternalStore(subscribe, () => state.version, () => 0);
