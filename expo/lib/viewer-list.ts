// A list of photos and videos handed to the viewer by a screen that has no folder to name, such as a cleaning
// tool, with what that screen has marked for removal, so a file can be looked at and marked without going back.
import { useSyncExternalStore } from "react";

import type { Entry } from "./files";

type Shown = { items: Entry[]; marked: ReadonlySet<string>; toggle: ((uri: string) => void) | null };

let state: Shown = { items: [], marked: new Set(), toggle: null };
const listeners = new Set<() => void>();

function publish(next: Partial<Shown>) {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The files the viewer walks through when it is opened with `list`. */
export const showInViewer = (items: Entry[]) => publish({ items });

/** What is marked for removal on the screen behind the viewer, and how to mark or unmark one file. */
export const setViewerMarks = (marked: ReadonlySet<string>, toggle: ((uri: string) => void) | null) => publish({ marked, toggle });

export const useViewerList = () => useSyncExternalStore(subscribe, () => state, () => state);
