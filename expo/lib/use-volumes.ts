// The phone's storage as it is now: read once, then kept current as a pendrive comes and goes.
import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { readVolumes, volumesAvailable, watchVolumes } from "@/modules/storage-volumes";

import { exampleSnapshot, isExample } from "./device-files";
import type { Snapshot } from "./files";

/** Whether this install notices a pendrive by itself. */
export const detectsPendrive = isExample || volumesAvailable;

export function useVolumes(): Snapshot | null {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(() => (isExample ? exampleSnapshot : readVolumes()));

  useEffect(() => {
    if (isExample || !volumesAvailable) return;
    const subscription = watchVolumes(setSnapshot);
    // The permission to see every folder is given outside the app, so it is read again on the way back.
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") setSnapshot(readVolumes());
    });
    return () => {
      subscription.remove();
      appState.remove();
    };
  }, []);

  return snapshot;
}
