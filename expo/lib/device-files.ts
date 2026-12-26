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
  findAvailable,
  findFilesAt,
  folderStatsOf,
  listAvailable,
  listFolderAt,
  openAccessSettings,
  readVolumes,
  spaceByKindAt,
  statsAvailable,
  zipAvailable,
  zipEntryNames,
  type ExtractProgress,
  type Find,
} from "@/modules/storage-volumes";

import {
  exampleAttach,
  exampleCreateFolder,
  exampleDetach,
  exampleExtract,
  exampleFind,
  exampleHas,
  exampleList,
  exampleRename,
  exampleSnapshot,
  exampleSpace,
  exampleZipEntries,
} from "./example-files";
import {
  collectionOf,
  extensionsShown,
  hasPreview,
  isHiddenName,
  mimeOf,
  nameFromUri,
  parentOf,
  phonePlaces,
  pinnedCollections,
  plainListing,
  setAsideNames,
  planExtraction,
  sortEntries,
  spaceKinds,
  TRASH_FOLDER,
  trimSlash,
  whatsappPlaces,
  type Collection,
  type Entry,
  type FolderStats,
  type Listing,
  type Pending,
  type Place,
  type Source,
  type SpaceByKind,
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

/** The address of the phone's own memory; null when this phone or this install cannot browse it. */
export function phoneRoot(): string | null {
  const phone = (isExample ? exampleSnapshot : readVolumes())?.volumes.find((volume) => volume.primary);
  return phone ? rootUriOf(phone) : null;
}

// The example addresses are plain text, not encoded.
const placed = (collection: Collection): Collection =>
  isExample ? { ...collection, roots: collection.roots.map((root) => decodeURIComponent(root)) } : collection;

/** A gathering of files by its key, on this phone; null when there is none or the memory cannot be browsed. */
export function collectionAt(key: string): Collection | null {
  const root = phoneRoot();
  const collection = root ? collectionOf(key, root) : null;
  return collection ? placed(collection) : null;
}

/** The gatherings a folder leads with: the camera, the downloads and so on inside Pictures; the camera inside Movies. */
export function pinsAt(folderUri: string): Collection[] {
  const root = phoneRoot();
  return root ? pinnedCollections(isExample ? encodeURI(folderUri) : folderUri, isExample ? encodeURI(root) : root).map(placed) : [];
}

/** The folders this folder leaves out while they are empty, by name in lower case. */
export function setAsideAt(folderUri: string): string[] {
  const root = phoneRoot();
  return root ? setAsideNames(isExample ? encodeURI(folderUri) : folderUri, isExample ? encodeURI(root) : root) : [];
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

/** Deletes a file, or a folder with everything in it, for good. The trash is where deletions go first. */
export function deleteEntry(entry: { uri: string; isFolder: boolean }): void {
  if (isExample) {
    exampleDetach(entry.uri, parentOf(entry.uri));
    return;
  }
  (entry.isFolder ? new Directory(entry.uri) : new File(entry.uri)).delete();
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
      exampleAttach(item, parentOf(item.uri), destUri);
      if (pending.mode === "move") exampleDetach(item.uri, parentOf(item.uri));
      continue;
    }
    const source = item.isFolder ? new Directory(item.uri) : new File(item.uri);
    const destination = new Directory(destUri);
    if (pending.mode === "copy") await source.copy(destination);
    else await source.move(destination);
  }
}

/** Lists a folder. Throws when the folder cannot be read, such as one the system protects. */
export function listFolder(uri: string, view: Listing = plainListing): Entry[] {
  // The system's hidden items stay out of sight unless the person asked to see them.
  if (isExample) return sortEntries(exampleList(uri).filter((entry) => view.hidden || !isHiddenName(entry.name)), view.order);
  const items = new Directory(uri).list().filter((item) => view.hidden || !isHiddenName(item.name || ""));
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
    view.order,
  );
}

/**
 * Lists a folder without holding the screen: on the phone the reading and the ordering happen outside the app's
 * own thread, in one answer for the whole folder. Rejects when the folder cannot be read.
 */
export async function readFolder(uri: string, view: Listing = plainListing): Promise<Entry[]> {
  if (!isExample && listAvailable && uri.startsWith("file://")) {
    const base = trimSlash(uri);
    const { names, folders, sizes, modified } = await listFolderAt(pathOf(base), view.hidden, view.order);
    return names.map((name, index) => entryAt(`${base}/${encodeURIComponent(name)}`, name, folders[index] ?? false, sizes[index], modified[index]));
  }
  // The reading waits for the screen to draw what it already has.
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(listFolder(uri, view));
      } catch (error) {
        reject(error instanceof Error ? error : new Error("unreadable"));
      }
    }, 0);
  });
}

/** Where an address of the phone's memory sits on the phone, as the system writes it. */
export function pathOf(uri: string): string {
  const text = trimSlash(uri).slice("file://".length);
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/**
 * An address a screen received from the one before, written again the way the app writes addresses. The way
 * there may hand it over decoded, and a name with a space, an accent or a # must mean the same file on both sides.
 */
export function fromRoute(uri: string | undefined): string {
  if (!uri) return "";
  if (isExample || !uri.startsWith("file://")) return uri;
  const text = uri.slice("file://".length);
  let path = text;
  try {
    path = decodeURIComponent(text);
  } catch {
    // Already plain text, with a % of its own in a name.
  }
  return uriOf(path);
}

/** The address of a place on the phone, each part of it encoded. */
export const uriOf = (path: string) => `file://${path.split("/").map(encodeURIComponent).join("/")}`;

function entryAt(address: string, name: string, isFolder: boolean, size?: number, modified?: number): Entry {
  if (isFolder) return { uri: address, name, isFolder: true };
  const details = { size: size ?? 0, modified: modified || null };
  return {
    uri: address,
    name,
    isFolder: false,
    details: () => details,
    preview: hasPreview(name) ? address : undefined,
    stamp: `${details.size}:${details.modified}`,
  };
}

// The most a gathering or a search brings: enough to find anything, never so much that the list crawls.
const FOUND_LIMIT = 3000;
const RECENT_LIMIT = 150;

/**
 * What a folder screen lists: a folder's own items, a gathering of files from wherever they sit, or what a search
 * finds under the folder. Rejects when a plain folder cannot be read; a gathering simply finds less.
 */
export async function readSource(source: Source, view: Listing): Promise<Entry[]> {
  const collection = source.collection ? collectionAt(source.collection) : null;
  const query = source.query?.trim() ?? "";
  if (!collection && !query) return readFolder(source.uri, view);
  const recent = collection?.show === "recent";
  const find: Find = {
    roots: collection ? collection.roots : [source.uri],
    extensions: collection ? extensionsShown(collection.show) : [],
    query,
    hidden: view.hidden,
    order: recent ? "date" : view.order,
    limit: recent ? RECENT_LIMIT : FOUND_LIMIT,
    skip: TRASH_FOLDER,
  };
  if (isExample) return exampleFind(find);
  if (!findAvailable) throw new Error("unavailable");
  const { paths, folders, sizes, modified } = await findFilesAt({ ...find, roots: find.roots.filter((root) => root.startsWith("file://")).map(pathOf) });
  return paths.map((path, index) =>
    entryAt(uriOf(path), path.slice(path.lastIndexOf("/") + 1), folders[index] ?? false, sizes[index], modified[index]),
  );
}

/** The space photos, videos, audio and documents take on the whole memory; null when it cannot be measured. */
export async function spaceByKind(rootUri: string): Promise<SpaceByKind | null> {
  if (isExample) return exampleSpace(rootUri, spaceKinds.map((kind) => [...kind.extensions]));
  if (!findAvailable || !rootUri.startsWith("file://")) return null;
  try {
    return await spaceByKindAt(pathOf(rootUri), spaceKinds.map((kind) => kind.extensions.join(",")), TRASH_FOLDER);
  } catch {
    return null;
  }
}

/**
 * The space a gathering's files take and how many they are, wherever they sit; null when it cannot be measured.
 */
export async function gatheredStats(collection: Collection, hidden = false): Promise<FolderStats | null> {
  const extensions = extensionsShown(collection.show);
  if (isExample) {
    const found = exampleFind({ roots: collection.roots, extensions, query: "", hidden, order: "name", limit: Number.MAX_SAFE_INTEGER, skip: TRASH_FOLDER });
    return { items: found.length, size: found.reduce((total, entry) => total + (entry.details?.().size ?? 0), 0) };
  }
  if (!findAvailable || extensions.length === 0) return null;
  try {
    const roots = [...new Set(collection.roots.filter((root) => root.startsWith("file://")).map(pathOf))];
    const measured = await Promise.all(roots.map((root) => spaceByKindAt(root, [extensions.join(",")], TRASH_FOLDER)));
    return {
      items: measured.reduce((total, space) => total + (space.counts[0] ?? 0), 0),
      size: measured.reduce((total, space) => total + (space.sizes[0] ?? 0), 0),
    };
  } catch {
    return null;
  }
}

function exampleStats(uri: string, deep: boolean, hidden: boolean): FolderStats {
  const entries = exampleList(uri).filter((entry) => hidden || !isHiddenName(entry.name));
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
export async function folderStats(uri: string, deep: boolean, hidden = false): Promise<FolderStats | null> {
  if (isExample) return exampleStats(uri, deep, hidden);
  try {
    if (statsAvailable && uri.startsWith("file://")) return await folderStatsOf(pathOf(uri), deep, hidden);
    const items = new Directory(uri).list().filter((item) => hidden || !isHiddenName(item.name || ""));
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
