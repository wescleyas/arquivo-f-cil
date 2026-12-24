// Reading the phone's folders. On Android and iPhone the system folder picker grants a folder; in the web preview
// there is no phone storage, so the same functions answer from an example.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { Directory, File, Paths } from "expo-file-system";
import type * as IntentLauncherModule from "expo-intent-launcher";
import type * as SharingModule from "expo-sharing";
import { Platform } from "react-native";

import { contentUriFor, openAccessSettings } from "@/modules/storage-volumes";

import {
  exampleAttach,
  exampleCreateFolder,
  exampleDetach,
  exampleFolders,
  exampleHas,
  exampleList,
  examplePick,
} from "./example-files";
import {
  isHiddenName,
  isRemovableUri,
  mimeOf,
  nameFromUri,
  phonePlaces,
  sortEntries,
  trimSlash,
  type Entry,
  type Pending,
  type Place,
  type SavedFolder,
  type Volume,
} from "./files";

const IntentLauncher: typeof IntentLauncherModule | null =
  Platform.OS === "android" && requireOptionalNativeModule("ExpoIntentLauncher") ? require("expo-intent-launcher") : null;
const Sharing: typeof SharingModule | null =
  Platform.OS === "ios" && requireOptionalNativeModule("ExpoSharing") ? require("expo-sharing") : null;

export const isExample = Platform.OS === "web";

export type { Entry, SavedFolder } from "./files";
export { exampleSnapshot } from "./example-files";

const STORE_KEY = "arquivo-facil/pastas-liberadas";
export async function loadSavedFolders(): Promise<SavedFolder[]> {
  if (isExample) return exampleFolders;
  try {
    const raw = await AsyncStorage.getItem(STORE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedFolder => item != null && typeof item.uri === "string" && typeof item.name === "string",
    );
  } catch {
    return [];
  }
}

export async function storeSavedFolders(folders: SavedFolder[]): Promise<void> {
  if (isExample) return;
  try {
    await AsyncStorage.setItem(STORE_KEY, JSON.stringify(folders));
  } catch {
    // The list still works until the app closes.
  }
}

/** Opens the system folder picker. Null when the person leaves without choosing. */
export async function pickFolder(startUri: string | null, saved: SavedFolder[]): Promise<SavedFolder | null> {
  if (isExample) return examplePick(startUri, saved);
  try {
    const directory = await Directory.pickDirectoryAsync(startUri ?? undefined);
    const uri = directory.uri;
    let name = "";
    try {
      name = directory.name;
    } catch {
      name = "";
    }
    return { uri, name: name.trim() || nameFromUri(uri), removable: isRemovableUri(uri) };
  } catch {
    return null;
  }
}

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
  const places = phonePlaces(rootUri, names);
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

/** Creates an empty folder inside a granted folder. Throws when the folder refuses changes. */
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

/** Copies or moves the chosen item into a folder, keeping its name. Check `pasteProblem` first: this never overwrites. */
export async function pasteEntry(pending: Pending, destUri: string): Promise<void> {
  if (isExample) {
    exampleAttach(pending, destUri);
    if (pending.mode === "move") exampleDetach(pending.uri, pending.parentUri);
    return;
  }
  const source = pending.isFolder ? new Directory(pending.uri) : new File(pending.uri);
  const destination = new Directory(destUri);
  if (pending.mode === "copy") {
    await source.copy(destination);
    return;
  }
  await source.move(destination);
}

/** Lists a granted folder. Throws when the folder cannot be read, such as after the pendrive is removed. */
export function listFolder(uri: string): Entry[] {
  if (isExample) return exampleList(uri);
  // On the phone's own memory the system's hidden items stay out of sight.
  const direct = uri.startsWith("file:");
  const items = new Directory(uri).list().filter((item) => !direct || !isHiddenName(item.name || ""));
  return sortEntries(
    items.map((item): Entry => {
      if (item instanceof File) {
        return {
          uri: trimSlash(item.uri),
          name: item.name || nameFromUri(item.uri),
          isFolder: false,
          details: () => ({ size: item.size ?? 0, modified: item.lastModified ?? null }),
        };
      }
      return { uri: trimSlash(item.uri), name: item.name || nameFromUri(item.uri), isFolder: true };
    }),
  );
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
