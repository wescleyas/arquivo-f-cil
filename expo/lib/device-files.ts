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
  isHiddenName,
  isRemovableUri,
  mimeOf,
  nameFromUri,
  phonePlaces,
  sortEntries,
  trimSlash,
  type Pending,
  type Place,
  type Snapshot,
  type Volume,
} from "./files";

const IntentLauncher: typeof IntentLauncherModule | null =
  Platform.OS === "android" && requireOptionalNativeModule("ExpoIntentLauncher") ? require("expo-intent-launcher") : null;
const Sharing: typeof SharingModule | null =
  Platform.OS === "ios" && requireOptionalNativeModule("ExpoSharing") ? require("expo-sharing") : null;

export const isExample = Platform.OS === "web";

export type Entry = {
  uri: string;
  name: string;
  isFolder: boolean;
  /** Read when the row is drawn, so a folder with thousands of files opens at once. */
  details?: () => { size: number; modified: number | null };
};

export type SavedFolder = { uri: string; name: string; removable: boolean };

const STORE_KEY = "arquivo-facil/pastas-liberadas";
const day = 86_400_000;

export const exampleSnapshot: Snapshot = {
  usbStorageDevices: 1,
  access: "granted",
  volumes: [
    { id: "primary", name: "Armazenamento interno", removable: false, primary: true, mounted: true, readOnly: false, initialUri: null, path: "primary" },
    { id: "3A1F-08C2", name: "SanDisk 32 GB", removable: true, primary: false, mounted: true, readOnly: false, initialUri: null, path: "3A1F-08C2" },
  ],
};

export const exampleFolders: SavedFolder[] = [
  { uri: "exemplo://3A1F-08C2/Fotos da viagem", name: "Fotos da viagem", removable: true },
];

const exampleExtra: SavedFolder[] = [
  { uri: "exemplo://3A1F-08C2/Música", name: "Música", removable: true },
  { uri: "exemplo://primary/WhatsApp", name: "WhatsApp", removable: false },
];

const exampleFiles: Record<string, [string, number, number][]> = {
  "exemplo://3A1F-08C2/Fotos da viagem": [
    ["Praia do Forte 1.jpg", 3_412_000, 3], ["Praia do Forte 2.jpg", 2_987_000, 3], ["Pelourinho.jpg", 4_120_000, 4],
    ["Farol da Barra.mp4", 48_300_000, 4], ["Roteiro.pdf", 412_000, 9],
  ],
  "exemplo://primary/Download": [
    ["Boleto dezembro.pdf", 96_000, 1], ["Comprovante Pix.pdf", 54_000, 2], ["Receita de bolo.txt", 2_100, 6],
    ["Planilha de gastos.xlsx", 31_000, 12], ["Áudio da reunião.m4a", 7_800_000, 15],
  ],
  "exemplo://primary/Documents": [
    ["Contrato de aluguel.pdf", 780_000, 30], ["RG frente.jpg", 1_200_000, 44], ["Currículo.docx", 64_000, 58],
  ],
  "exemplo://3A1F-08C2/Música": [["Forró pé de serra.mp3", 6_100_000, 20], ["Samba de roda.mp3", 5_400_000, 20]],
  "exemplo://primary/WhatsApp": [["Imagem recebida.jpg", 880_000, 0], ["Documento recebido.pdf", 220_000, 2]],
  "exemplo://3A1F-08C2/Fotos da viagem/Praia": [["Pôr do sol.jpg", 2_640_000, 3], ["Coqueiros.jpg", 3_050_000, 3]],
  "exemplo://primary/DCIM/Camera": [
    ["IMG_20261223_184502.jpg", 3_870_000, 0], ["IMG_20261222_101233.jpg", 4_210_000, 1], ["IMG_20261220_163040.jpg", 3_340_000, 3],
    ["VID_20261220_163512.mp4", 86_400_000, 3], ["IMG_20261214_092755.jpg", 2_960_000, 9],
  ],
  "exemplo://primary/Pictures/Screenshots": [["Screenshot_20261221-213344.png", 640_000, 2], ["Screenshot_20261216-081902.png", 710_000, 7]],
  "exemplo://primary/Music": [["Asa Branca.mp3", 5_900_000, 40], ["Aquarela.mp3", 6_700_000, 40]],
  "exemplo://primary/Movies": [["Aniversário da Lúcia.mp4", 212_000_000, 18]],
};

const exampleSubfolders: Record<string, string[]> = {
  "exemplo://3A1F-08C2/Fotos da viagem": ["Praia"],
  "exemplo://3A1F-08C2": ["Fotos da viagem", "Música"],
  "exemplo://primary": ["Android", "DCIM", "Documents", "Download", "Movies", "Music", "Pictures", "WhatsApp"],
  "exemplo://primary/DCIM": ["Camera"],
  "exemplo://primary/Pictures": ["Screenshots"],
  "exemplo://primary/Android": [],
};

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
  if (isExample) {
    const pool = [...exampleFolders, ...exampleExtra];
    const wanted = startUri ? pool.filter((item) => item.removable) : pool;
    return wanted.find((item) => !saved.some((folder) => folder.uri === item.uri)) ?? null;
  }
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

type ExampleNode = { name: string; isFolder: boolean; size: number; daysAgo: number };

// The example folders as one changeable tree, so creating, copying, moving and deleting can be tried without a phone.
const exampleTree = new Map<string, ExampleNode[]>();
for (const [uri, files] of Object.entries(exampleFiles)) {
  exampleTree.set(uri, files.map(([name, size, daysAgo]) => ({ name, isFolder: false, size, daysAgo })));
}
for (const [uri, names] of Object.entries(exampleSubfolders)) {
  exampleTree.set(uri, [...names.map((name) => ({ name, isFolder: true, size: 0, daysAgo: 0 })), ...(exampleTree.get(uri) ?? [])]);
}

const under = (uri: string) => (key: string) => key === uri || key.startsWith(`${uri}/`);

function exampleDetach(uri: string, parentUri: string): () => void {
  const siblings = exampleTree.get(parentUri) ?? [];
  const name = uri.slice(parentUri.length + 1);
  const node = siblings.find((item) => item.name === name);
  const kept = [...exampleTree.entries()].filter(([key]) => under(uri)(key));
  exampleTree.set(parentUri, siblings.filter((item) => item !== node));
  for (const [key] of kept) exampleTree.delete(key);
  return () => {
    if (node) exampleTree.set(parentUri, [...(exampleTree.get(parentUri) ?? []), node]);
    for (const [key, value] of kept) exampleTree.set(key, value);
  };
}

function exampleAttach(pending: Pending, destUri: string) {
  const node = (exampleTree.get(pending.parentUri) ?? []).find((item) => item.name === pending.name);
  if (!node) throw new Error("missing");
  const copies = [...exampleTree.entries()]
    .filter(([key]) => under(pending.uri)(key))
    .map(([key, value]): [string, ExampleNode[]] => [`${destUri}/${pending.name}${key.slice(pending.uri.length)}`, value.map((item) => ({ ...item }))]);
  for (const [key, value] of copies) exampleTree.set(key, value);
  exampleTree.set(destUri, [...(exampleTree.get(destUri) ?? []), { ...node }]);
}

/** The address for browsing a whole volume directly; null when this phone or this install cannot. */
export function rootUriOf(volume: Volume): string | null {
  if (!volume.path) return null;
  return isExample ? `exemplo://${volume.path}` : `file://${volume.path.split("/").map(encodeURIComponent).join("/")}`;
}

export function canBrowse(uri: string): boolean {
  if (isExample) return exampleTree.has(uri);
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
    exampleTree.set(parentUri, [...(exampleTree.get(parentUri) ?? []), { name, isFolder: true, size: 0, daysAgo: 0 }]);
    exampleTree.set(`${parentUri}/${name}`, []);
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
  if (isExample) {
    return sortEntries(
      (exampleTree.get(uri) ?? []).map((node): Entry => {
        if (node.isFolder) return { uri: `${uri}/${node.name}`, name: node.name, isFolder: true };
        return {
          uri: `${uri}/${node.name}`,
          name: node.name,
          isFolder: false,
          details: () => ({ size: node.size, modified: Date.now() - node.daysAgo * day }),
        };
      }),
    );
  }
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
