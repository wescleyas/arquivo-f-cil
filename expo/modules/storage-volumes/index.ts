/**
 * The phone's own memory, Android only: where it sits, whether the app may see every folder, the screen that
 * allows it, addresses other apps may open and zip extraction. Missing on iOS, in Quick view and in an app built before this module.
 */
import { requireOptionalNativeModule } from "expo";

import type { FolderStats, Snapshot } from "@/lib/files";

type NativeVolumes = {
  getSnapshot(): Snapshot;
  // Missing in an installed app built before the phone's memory could be browsed.
  openAllFilesSettings?(): boolean;
  contentUri?(path: string): string | null;
  // Missing in an installed app built before zips could be extracted.
  zipEntries?(path: string): Promise<string[]>;
  extractZip?(path: string, destination: string, entries: string[], strip: number): Promise<number>;
  // Missing in an installed app built before folders were listed here.
  listFolder?(path: string): Promise<Listing>;
  // Missing in an installed app built before folders showed their size.
  folderStats?(path: string, deep: boolean): Promise<FolderStats>;
  addListener?(event: "onExtractProgress", listener: (progress: ExtractProgress) => void): { remove(): void };
};

/** A folder's items in the order they are shown, as four lists of the same length. */
export type Listing = { names: string[]; folders: boolean[]; sizes: number[]; modified: number[] };

export type ExtractProgress = { done: number; total: number };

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

/** Whether this install can list a folder off the screen's thread, already in order. */
export const listAvailable = native?.listFolder != null;

/** Everything a folder shows, folders first and in alphabetical order. Rejects when it cannot be read. */
export async function listFolderAt(path: string): Promise<Listing> {
  if (!native?.listFolder) throw new Error("unavailable");
  return native.listFolder(path);
}

/** Whether this install can measure a folder without reading it into JS. */
export const statsAvailable = native?.folderStats != null;

/** A folder's number of items and, when `deep`, the space of everything inside it. Rejects when it cannot be read. */
export async function folderStatsOf(path: string, deep: boolean): Promise<FolderStats> {
  if (!native?.folderStats) throw new Error("unavailable");
  return native.folderStats(path, deep);
}

/** Whether this install can read and extract zip files. */
export const zipAvailable = native?.zipEntries != null && native.extractZip != null;

/** The names of everything inside a zip, as the zip writes them. Rejects when the file is not a readable zip. */
export async function zipEntryNames(path: string): Promise<string[]> {
  if (!native?.zipEntries) throw new Error("unavailable");
  return native.zipEntries(path);
}

/** Writes the named entries of a zip into a new folder, telling how far it is along the way. */
export async function extractZipTo(
  path: string,
  destination: string,
  entries: string[],
  strip: number,
  onProgress?: (progress: ExtractProgress) => void,
): Promise<void> {
  if (!native?.extractZip) throw new Error("unavailable");
  const subscription = onProgress ? native.addListener?.("onExtractProgress", onProgress) : undefined;
  try {
    await native.extractZip(path, destination, entries, strip);
  } finally {
    subscription?.remove();
  }
}
