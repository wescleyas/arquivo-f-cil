// Reading the phone's folders. On Android and iPhone the system folder picker grants a folder; in the web preview
// there is no phone storage, so the same functions answer from an example.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { requireOptionalNativeModule } from "expo";
import { Directory, File } from "expo-file-system";
import type * as IntentLauncherModule from "expo-intent-launcher";
import type * as SharingModule from "expo-sharing";
import { Platform } from "react-native";

import { isRemovableUri, mimeOf, nameFromUri, sortEntries, type Snapshot } from "./files";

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
  volumes: [
    { id: "primary", name: "Armazenamento interno", removable: false, primary: true, mounted: true, readOnly: false, initialUri: null },
    { id: "3A1F-08C2", name: "SanDisk 32 GB", removable: true, primary: false, mounted: true, readOnly: false, initialUri: null },
  ],
};

export const exampleFolders: SavedFolder[] = [
  { uri: "exemplo://3A1F-08C2/Fotos da viagem", name: "Fotos da viagem", removable: true },
  { uri: "exemplo://primary/Download", name: "Download", removable: false },
  { uri: "exemplo://primary/Documentos", name: "Documentos", removable: false },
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
  "exemplo://primary/Documentos": [
    ["Contrato de aluguel.pdf", 780_000, 30], ["RG frente.jpg", 1_200_000, 44], ["Currículo.docx", 64_000, 58],
  ],
  "exemplo://3A1F-08C2/Música": [["Forró pé de serra.mp3", 6_100_000, 20], ["Samba de roda.mp3", 5_400_000, 20]],
  "exemplo://primary/WhatsApp": [["Imagem recebida.jpg", 880_000, 0], ["Documento recebido.pdf", 220_000, 2]],
  "exemplo://3A1F-08C2/Fotos da viagem/Praia": [["Pôr do sol.jpg", 2_640_000, 3], ["Coqueiros.jpg", 3_050_000, 3]],
};

const exampleSubfolders: Record<string, string[]> = { "exemplo://3A1F-08C2/Fotos da viagem": ["Praia"] };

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

/** Lists a granted folder. Throws when the folder cannot be read, such as after the pendrive is removed. */
export function listFolder(uri: string): Entry[] {
  if (isExample) {
    const folders = (exampleSubfolders[uri] ?? []).map((name) => ({ uri: `${uri}/${name}`, name, isFolder: true }));
    const files = (exampleFiles[uri] ?? []).map(([name, size, daysAgo]) => ({
      uri: `${uri}/${name}`,
      name,
      isFolder: false,
      details: () => ({ size, modified: Date.now() - daysAgo * day }),
    }));
    return sortEntries([...folders, ...files]);
  }
  const items = new Directory(uri).list();
  return sortEntries(
    items.map((item): Entry => {
      if (item instanceof File) {
        return {
          uri: item.uri,
          name: item.name || nameFromUri(item.uri),
          isFolder: false,
          details: () => ({ size: item.size ?? 0, modified: item.lastModified ?? null }),
        };
      }
      return { uri: item.uri, name: item.name || nameFromUri(item.uri), isFolder: true };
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
      await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
        data: entry.uri,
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
