// How a folder is shown, as a list or as a grid of two columns: each folder keeps its own choice between visits,
// and a folder never chosen for is a list.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";

import { plainAddress } from "./files";

export type ViewMode = "list" | "grid";

const STORE_KEY = "arquivo-facil/visualizacao-por-pasta";
// Only the folders shown as a grid are kept: every other one is a list.
const KEPT_FOLDERS = 400;
let grids = new Set<string>();
let loaded = false;
const listeners = new Set<() => void>();

function publish(next: Set<string>) {
  grids = next;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The name a screen's choice is kept under: the home screen, a gathering, or a folder by its address. */
export const viewKey = (place: { uri: string; collection?: string } | "home") =>
  place === "home" ? "home" : place.collection ? `gathered:${place.collection}` : plainAddress(place.uri);

/** The button that switches the view: it names and draws the view it leads to. */
export const viewToggle = (current: ViewMode) =>
  current === "list"
    ? ({ icon: "square.grid.2x2", label: "Ver em grade" } as const)
    : ({ icon: "list.bullet", label: "Ver em lista" } as const);

export function toggleViewMode(key: string) {
  const next = new Set(grids);
  if (!next.delete(key)) next.add(key);
  publish(next);
  AsyncStorage.setItem(STORE_KEY, JSON.stringify([...next].slice(-KEPT_FOLDERS))).catch(() => {
    // The choice still holds until the app closes.
  });
}

export function useViewMode(key: string): ViewMode {
  useEffect(() => {
    if (loaded) return;
    loaded = true;
    AsyncStorage.getItem(STORE_KEY)
      .then((saved) => {
        const stored: unknown = saved ? JSON.parse(saved) : null;
        if (Array.isArray(stored)) publish(new Set([...stored.filter((item): item is string => typeof item === "string"), ...grids]));
      })
      .catch(() => {
        // Every folder stays a list.
      });
  }, []);
  return useSyncExternalStore(subscribe, () => (grids.has(key) ? "grid" : "list"), () => "list" as ViewMode);
}
