/**
 * The phone's storage volumes, Android only: internal storage, SD card and USB drive, with a change event when
 * one is plugged in or removed. Missing on iOS, in Quick view and in an installed app built before this module.
 */
import { requireOptionalNativeModule } from "expo";

import type { Snapshot } from "@/lib/files";

type NativeVolumes = {
  getSnapshot(): Snapshot;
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

export function watchVolumes(listener: (snapshot: Snapshot) => void): { remove(): void } {
  try {
    return native?.addListener("onChange", listener) ?? { remove() {} };
  } catch {
    return { remove() {} };
  }
}
