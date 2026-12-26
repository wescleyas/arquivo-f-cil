/**
 * The phone's own memory, Android only: where it sits, whether the app may see every folder, the screen that
 * allows it, addresses other apps may open and zip extraction. Missing on iOS, in Quick view and in an app built before this module.
 */
import { requireOptionalNativeModule } from "expo";

import type { FolderStats, Order, Snapshot, SpaceByKind } from "@/lib/files";

type NativeVolumes = {
  getSnapshot(): Snapshot;
  // Missing in an installed app built before the phone's memory could be browsed.
  openAllFilesSettings?(): boolean;
  contentUri?(path: string): string | null;
  // Missing in an installed app built before zips could be extracted.
  zipEntries?(path: string): Promise<string[]>;
  extractZip?(path: string, destination: string, entries: string[], strip: number): Promise<number>;
  // Missing in an installed app built before folders were listed here.
  listFolder?(path: string, hidden: boolean, order: Order): Promise<Listing>;
  // Missing in an installed app built before files could be searched and gathered by kind.
  findFiles?(roots: string[], extensions: string[], query: string, hidden: boolean, order: Order, limit: number, skip: string): Promise<Found>;
  spaceByKind?(root: string, groups: string[], skip: string): Promise<SpaceByKind>;
  // Missing in an installed app built before folders showed their size.
  folderStats?(path: string, deep: boolean, hidden: boolean): Promise<FolderStats>;
  addListener?(event: "onExtractProgress", listener: (progress: ExtractProgress) => void): { remove(): void };
};

/** A folder's items in the order they are shown, as four lists of the same length. */
export type Listing = { names: string[]; folders: boolean[]; sizes: number[]; modified: number[] };

/** Files found under one or more folders, in the order they are shown, each by its whole path. */
export type Found = { paths: string[]; folders: boolean[]; sizes: number[]; modified: number[] };

/** What to look for under some folders: endings, a piece of the name, or every file when neither is given. */
export type Find = { roots: string[]; extensions: string[]; query: string; hidden: boolean; order: Order; limit: number; skip: string };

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
export async function listFolderAt(path: string, hidden: boolean, order: Order): Promise<Listing> {
  if (!native?.listFolder) throw new Error("unavailable");
  return native.listFolder(path, hidden, order);
}

/** Whether this install can search the memory and gather files by kind. */
export const findAvailable = native?.findFiles != null;

/** The files found under the folders, read and ordered off the screen's thread. */
export async function findFilesAt(find: Find): Promise<Found> {
  if (!native?.findFiles) throw new Error("unavailable");
  return native.findFiles(find.roots, find.extensions, find.query, find.hidden, find.order, find.limit, find.skip);
}

/** The space and number of files of each group of endings over a folder; each group is written "jpg,png,…". */
export async function spaceByKindAt(root: string, groups: string[], skip: string): Promise<SpaceByKind> {
  if (!native?.spaceByKind) throw new Error("unavailable");
  return native.spaceByKind(root, groups, skip);
}

/** Whether this install can measure a folder without reading it into JS. */
export const statsAvailable = native?.folderStats != null;

/** A folder's number of items and, when `deep`, the space of everything inside it. Rejects when it cannot be read. */
export async function folderStatsOf(path: string, deep: boolean, hidden: boolean): Promise<FolderStats> {
  if (!native?.folderStats) throw new Error("unavailable");
  return native.folderStats(path, deep, hidden);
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
