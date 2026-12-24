// How folders are shown, as a list or as a grid of two columns: one choice for the whole app, kept between visits.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useSyncExternalStore } from "react";

export type ViewMode = "list" | "grid";

const STORE_KEY = "arquivo-facil/visualizacao";
let mode: ViewMode = "list";
let loaded = false;
const listeners = new Set<() => void>();

function publish(next: ViewMode) {
  mode = next;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The button that switches the view: it names and draws the view it leads to. */
export const viewToggle = (current: ViewMode) =>
  current === "list"
    ? ({ icon: "square.grid.2x2", label: "Ver em grade" } as const)
    : ({ icon: "list.bullet", label: "Ver em lista" } as const);

export function toggleViewMode() {
  publish(mode === "list" ? "grid" : "list");
  AsyncStorage.setItem(STORE_KEY, mode).catch(() => {
    // The choice still holds until the app closes.
  });
}

export function useViewMode(): ViewMode {
  useEffect(() => {
    if (loaded) return;
    loaded = true;
    AsyncStorage.getItem(STORE_KEY)
      .then((saved) => {
        if (saved === "grid" || saved === "list") publish(saved);
      })
      .catch(() => {
        // The list stays.
      });
  }, []);
  return useSyncExternalStore(subscribe, () => mode, () => "list" as ViewMode);
}
