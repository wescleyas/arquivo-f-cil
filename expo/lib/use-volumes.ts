// The phone's memory as it is now: read once, then again each time the person comes back to the app.
import { useEffect, useState } from "react";
import { AppState } from "react-native";

import { readVolumes, volumesAvailable } from "@/modules/storage-volumes";

import { exampleSnapshot, isExample } from "./device-files";
import type { Snapshot } from "./files";

export function useVolumes(): Snapshot | null {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(() => (isExample ? exampleSnapshot : readVolumes()));

  useEffect(() => {
    if (isExample || !volumesAvailable) return;
    // The permission to see every folder is given outside the app, so it is read again on the way back.
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") setSnapshot(readVolumes());
    });
    return () => appState.remove();
  }, []);

  return snapshot;
}
