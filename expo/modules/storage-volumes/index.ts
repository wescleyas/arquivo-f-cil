/**
 * The phone's storage volumes, Android only: internal storage, SD card and USB drive, with a change event when
 * one is plugged in or removed. Missing on iOS, in Quick view and in an installed app built before this module.
 */
import { requireOptionalNativeModule } from "expo";

import type { Snapshot } from "@/lib/files";

type NativeVolumes = {
  getSnapshot(): Snapshot;
  // Missing in an installed app built before the phone's memory could be browsed.
  openAllFilesSettings?(): boolean;
  contentUri?(path: string): string | null;
  addListener(event: "onChange", listener: (snapshot: Snapshot) => void): { remove(): void };
};

const native = requireOptionalNativeModule<NativeVolumes>("LovableStorageVolumes");

export const volumesAvailable = native != null;

export function readVolumes(): Snapshot | null {
  try {
    return native?.getSnapshot() ?? null;
  } catch {
    return null;
  }
}

/** Opens the Android screen where the person allows the app to see every folder. False when it cannot. */
export function openAccessSettings(): boolean {
  try {
    return native?.openAllFilesSettings?.() ?? false;
  } catch {
    return false;
  }
}

/** The address another app may open for a file on the phone's memory; null when this install cannot make one. */
export function contentUriFor(path: string): string | null {
  try {
    return native?.contentUri?.(path) ?? null;
  } catch {
    return null;
  }
}

export function watchVolumes(listener: (snapshot: Snapshot) => void): { remove(): void } {
  try {
    return native?.addListener("onChange", listener) ?? { remove() {} };
  } catch {
    return { remove() {} };
  }
}
