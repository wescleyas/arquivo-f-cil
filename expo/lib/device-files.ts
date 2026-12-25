// Reading and changing the phone's folders. Where there is no phone storage, such as Quick view, the same functions
// answer from an example.
import { requireOptionalNativeModule } from "expo";
import { Directory, File, Paths } from "expo-file-system";
import type * as IntentLauncherModule from "expo-intent-launcher";
import type * as SharingModule from "expo-sharing";
import { Platform } from "react-native";

import {
  contentUriFor,
  extractZipTo,
  folderStatsOf,
  listAvailable,
  listFolderAt,
  openAccessSettings,
  statsAvailable,
  zipAvailable,
  zipEntryNames,
  type ExtractProgress,
} from "@/modules/storage-volumes";

import {
  exampleAttach,
  exampleCreateFolder,
  exampleDetach,
  exampleExtract,
  exampleHas,
  exampleList,
  exampleRename,
  exampleZipEntries,
} from "./example-files";
import {
  hasPreview,
  isHiddenName,
  mimeOf,
  nameFromUri,
  phonePlaces,
  planExtraction,
  sortEntries,
  trimSlash,
  whatsappPlaces,
  type Entry,
  type FolderStats,
  type Pending,
  type Place,
  type Volume,
} from "./files";

const IntentLauncher: typeof IntentLauncherModule | null =
  Platform.OS === "android" && requireOptionalNativeModule("ExpoIntentLauncher") ? require("expo-intent-launcher") : null;
const Sharing: typeof SharingModule | null =
  Platform.OS === "ios" && requireOptionalNativeModule("ExpoSharing") ? require("expo-sharing") : null;

export const isExample = Platform.OS === "web";

export type { Entry } from "./files";
export { exampleSnapshot } from "./example-files";

/** The address for browsing a whole volume directly; null when this phone or this install cannot. */
export function rootUriOf(volume: Volume): string | null {
  if (!volume.path) return null;
  return isExample ? `exemplo://${volume.path}` : `file://${volume.path.split("/").map(encodeURIComponent).join("/")}`;
}

export function canBrowse(uri: string): boolean {
  if (isExample) return exampleHas(uri);
  try {
    return new Directory(uri).exists;
  } catch {
    return false;
  }
}

/** The whole memory and the standard folders this phone has. */
export function phonePlacesAt(rootUri: string): Place[] {
  let names: string[] = [];
  try {
    names = listFolder(rootUri).filter((entry) => entry.isFolder).map((entry) => entry.name);
  } catch {
    names = [];
  }
  // WhatsApp keeps what it receives deep inside the memory, out of the folders people look in.
  const whatsapp = whatsappPlaces(rootUri).filter((place) => canBrowse(isExample ? decodeURIComponent(place.uri) : place.uri));
  const places = phonePlaces(rootUri, names, whatsapp);
  // The example addresses are plain text, not encoded.
  return isExample ? places.map((place) => ({ ...place, uri: decodeURIComponent(place.uri) })) : places;
}

/** Free and total space of the phone's memory, in bytes. */
export function storageSpace(): { free: number; total: number } | null {
  if (isExample) return { free: 41.3 * 1024 ** 3, total: 128 * 1024 ** 3 };
  try {
    const free = Paths.availableDiskSpace;
    const total = Paths.totalDiskSpace;
    return total > 0 ? { free, total } : null;
  } catch {
    return null;
  }
}

/** Sends the person to the Android screen that allows the app to see every folder. False when it cannot open. */
export function requestPhoneAccess(): boolean {
  return openAccessSettings();
}

/** Creates an empty folder inside a folder. Throws when the folder refuses changes. */
export function createFolder(parentUri: string, name: string): void {
  if (isExample) {
    exampleCreateFolder(parentUri, name);
    return;
  }
  new Directory(parentUri).createDirectory(name);
}

/** Deletes a file, or a folder with everything in it. Only the example can put it back: the phone has no trash. */
export function removeEntry(entry: Entry, parentUri: string): (() => void) | null {
  if (isExample) return exampleDetach(entry.uri, parentUri);
  (entry.isFolder ? new Directory(entry.uri) : new File(entry.uri)).delete();
  return null;
}

/** Gives a file or folder another name in the same place. Check `renameProblem` first: this never overwrites. */
export function renameEntry(entry: { uri: string; isFolder: boolean }, parentUri: string, name: string): void {
  if (isExample) {
    exampleRename(entry.uri, parentUri, name);
    return;
  }
  (entry.isFolder ? new Directory(entry.uri) : new File(entry.uri)).rename(name);
}

/** Copies or moves the chosen items into a folder, keeping their names. Check `pasteProblem` first: this never overwrites. */
export async function pasteEntry(pending: Pending, destUri: string): Promise<void> {
  for (const item of pending.items) {
    if (isExample) {
      exampleAttach(item, pending.parentUri, destUri);
      if (pending.mode === "move") exampleDetach(item.uri, pending.parentUri);
      continue;
    }
    const source = item.isFolder ? new Directory(item.uri) : new File(item.uri);
    const destination = new Directory(destUri);
    if (pending.mode === "copy") await source.copy(destination);
    else await source.move(destination);
  }
}

/** Lists a folder. Throws when the folder cannot be read, such as one the system protects. */
export function listFolder(uri: string): Entry[] {
  if (isExample) return exampleList(uri);
  // On the phone's own memory the system's hidden items stay out of sight.
  const direct = uri.startsWith("file:");
  const items = new Directory(uri).list().filter((item) => !direct || !isHiddenName(item.name || ""));
  return sortEntries(
    items.map((item): Entry => {
      if (item instanceof File) {
        const name = item.name || nameFromUri(item.uri);
        return {
          uri: trimSlash(item.uri),
          name,
          isFolder: false,
          details: () => ({ size: item.size ?? 0, modified: item.lastModified ?? null }),
          preview: hasPreview(name) ? item.uri : undefined,
        };
      }
      return { uri: trimSlash(item.uri), name: item.name || nameFromUri(item.uri), isFolder: true };
    }),
  );
}

/**
 * Lists a folder without holding the screen: on the phone the reading and the ordering happen outside the app's
 * own thread, in one answer for the whole folder. Rejects when the folder cannot be read.
 */
export async function readFolder(uri: string): Promise<Entry[]> {
  if (!isExample && listAvailable && uri.startsWith("file://")) {
    const base = trimSlash(uri);
    const { names, folders, sizes, modified } = await listFolderAt(decodeURIComponent(base.slice("file://".length)));
    return names.map((name, index): Entry => {
      const address = `${base}/${encodeURIComponent(name)}`;
      if (folders[index]) return { uri: address, name, isFolder: true };
      const details = { size: sizes[index] ?? 0, modified: modified[index] || null };
      return {
        uri: address,
        name,
        isFolder: false,
        details: () => details,
        preview: hasPreview(name) ? address : undefined,
        stamp: `${details.size}:${details.modified}`,
      };
    });
  }
  // The reading waits for the screen to draw what it already has.
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(listFolder(uri));
      } catch (error) {
        reject(error instanceof Error ? error : new Error("unreadable"));
      }
    }, 0);
  });
}

function exampleStats(uri: string, deep: boolean): FolderStats {
  const entries = exampleList(uri);
  if (!deep) return { items: entries.length, size: null };
  let size = 0;
  const walk = (folder: string) => {
    for (const entry of exampleList(folder)) {
      if (entry.isFolder) walk(entry.uri);
      else size += entry.details?.().size ?? 0;
    }
  };
  walk(uri);
  return { items: entries.length, size };
}

/**
 * How many items a folder shows and, when `deep`, the space everything inside it takes. An install that cannot
 * measure answers the number of items alone; null when the folder cannot be read.
 */
export async function folderStats(uri: string, deep: boolean): Promise<FolderStats | null> {
  if (isExample) return exampleStats(uri, deep);
  try {
    const direct = uri.startsWith("file://");
    if (statsAvailable && direct) return await folderStatsOf(decodeURIComponent(trimSlash(uri).slice("file://".length)), deep);
    const items = new Directory(uri).list().filter((item) => !direct || !isHiddenName(item.name || ""));
    return { items: items.length, size: null };
  } catch {
    return null;
  }
}

export type Extracted = { folder: string; uri: string; files: number };

/** Why a zip was not extracted: this install cannot, the zip holds nothing worth taking, or reading it failed. */
export type ExtractFailure = "unavailable" | "empty" | "failed";

/**
 * Extracts a zip into a new folder beside it, as `planExtraction` decides. Answers the new folder, or why not.
 * `existing` are the names already in the folder, so nothing is ever overwritten.
 */
export async function extractZip(
  entry: Entry,
  parentUri: string,
  existing: string[],
  onProgress?: (progress: ExtractProgress) => void,
): Promise<Extracted | ExtractFailure> {
  if (isExample) {
    const plan = planExtraction(entry.name, exampleZipEntries(entry.name), existing);
    if (!plan) return "empty";
    exampleExtract(parentUri, plan);
    return { folder: plan.folder, uri: `${parentUri}/${plan.folder}`, files: plan.files };
  }
  if (!zipAvailable || !entry.uri.startsWith("file://")) return "unavailable";
  try {
    const path = (uri: string) => decodeURIComponent(uri.slice("file://".length));
    const plan = planExtraction(entry.name, await zipEntryNames(path(entry.uri)), existing);
    if (!plan) return "empty";
    await extractZipTo(path(entry.uri), `${path(trimSlash(parentUri))}/${plan.folder}`, plan.entries, plan.strip, onProgress);
    return { folder: plan.folder, uri: `${trimSlash(parentUri)}/${encodeURIComponent(plan.folder)}`, files: plan.files };
  } catch {
    return "failed";
  }
}

export type OpenResult = "opened" | "example" | "unavailable" | "failed";

/** Hands a file to the phone's own app for it. */
export async function openFile(entry: Entry): Promise<OpenResult> {
  if (isExample) return "example";
  try {
    if (Platform.OS === "android") {
      if (!IntentLauncher) return "unavailable";
      // A file reached by its place on the phone is handed over under an address the other app is allowed to read.
      let data: string | null = entry.uri;
      if (entry.uri.startsWith("file://")) data = contentUriFor(decodeURIComponent(entry.uri.slice("file://".length)));
      if (!data) return "unavailable";
      await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
        data,
        type: mimeOf(entry.name),
        flags: 1, // FLAG_GRANT_READ_URI_PERMISSION: the opening app may read this one file.
      });
      return "opened";
    }
    if (!Sharing) return "unavailable";
    await Sharing.shareAsync(entry.uri);
    return "opened";
  } catch {
    return "failed";
  }
}
