// Rules of the file browser that need no phone: how entries sort and read, and what creating, renaming and pasting allow.

export type Kind = "folder" | "image" | "audio" | "video" | "pdf" | "archive" | "doc";

export type Volume = {
  id: string;
  name: string;
  primary: boolean;
  /** Where the volume sits on the phone, for browsing it directly; missing on older Android and older installs. */
  path?: string | null;
};

/** Whether the app may see every folder of the phone: allowed, still to be allowed, or not offered by this phone. */
export type Access = "granted" | "needed" | "unavailable";

export type Snapshot = { volumes: Volume[]; access?: Access };

/** A file or folder as the browser lists it. */
export type Entry = {
  uri: string;
  name: string;
  isFolder: boolean;
  /** Read when the row is drawn, so a folder with thousands of files opens at once. */
  details?: () => { size: number; modified: number | null };
};

export const trimSlash = (uri: string) => uri.replace(/\/+$/, "");

export type Place = { key: string; label: string; uri: string };

// The folders every Android phone has, under the names people call them.
const standardFolders: [key: string, label: string, folder: string][] = [
  ["download", "Downloads", "Download"],
  ["camera", "Câmera", "DCIM"],
  ["pictures", "Imagens", "Pictures"],
  ["movies", "Vídeos", "Movies"],
  ["music", "Músicas", "Music"],
  ["documents", "Documentos", "Documents"],
];

/** The shortcuts of the phone's memory: the whole memory first, then each standard folder that exists on this phone. */
export function phonePlaces(rootUri: string, folderNames: string[]): Place[] {
  const root = trimSlash(rootUri);
  const places: Place[] = [{ key: "root", label: "Memória interna", uri: root }];
  for (const [key, label, folder] of standardFolders) {
    const found = folderNames.find((name) => name.toLowerCase() === folder.toLowerCase());
    if (found) places.push({ key, label, uri: `${root}/${encodeURIComponent(found)}` });
  }
  return places;
}

/** Files and folders whose name starts with a dot are the system's own, kept out of sight. */
export const isHiddenName = (name: string) => name.startsWith(".");

/** How much of the phone's memory is taken, from 0 to 1, for the bar on the home screen. */
export function usedShare(space: { free: number; total: number }): number {
  if (space.total <= 0) return 0;
  return Math.min(1, Math.max(0, (space.total - space.free) / space.total));
}

const extensions: Record<string, Kind> = {
  jpg: "image", jpeg: "image", png: "image", webp: "image", gif: "image", heic: "image", bmp: "image", svg: "image",
  mp3: "audio", wav: "audio", ogg: "audio", m4a: "audio", flac: "audio", aac: "audio",
  mp4: "video", mov: "video", webm: "video", mkv: "video", avi: "video", "3gp": "video",
  pdf: "pdf",
  zip: "archive", rar: "archive", "7z": "archive", tar: "archive", gz: "archive",
};

/** The part after the last dot, in lower case; empty when the name has none. */
export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

export function kindOf(name: string, isFolder = false): Kind {
  if (isFolder) return "folder";
  return extensions[extensionOf(name)] ?? "doc";
}

const mimes: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", heic: "image/heic",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4", flac: "audio/flac",
  mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska",
  pdf: "application/pdf", zip: "application/zip", txt: "text/plain", csv: "text/csv",
  doc: "application/msword", xls: "application/vnd.ms-excel",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export function mimeOf(name: string): string {
  return mimes[extensionOf(name)] ?? "*/*";
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = size / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const text = value >= 10 || Number.isInteger(value) ? value.toFixed(0) : value.toFixed(1).replace(".", ",");
  return `${text} ${units[unit]}`;
}

export function shortDate(time: number): string {
  const date = new Date(time);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${two(date.getFullYear() % 100)}`;
}

/** Folders first, then names in the order people read them (Foto 2 before Foto 10). */
export function sortEntries<T extends { name: string; isFolder: boolean }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => {
    if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
    return a.name.localeCompare(b.name, "pt-BR", { numeric: true, sensitivity: "base" });
  });
}

/** The last readable part of a folder address, for a folder the system gave no name. */
export function nameFromUri(uri: string): string {
  let text = uri;
  try {
    text = decodeURIComponent(uri);
  } catch {
    // Keep the raw address.
  }
  const part = text.replace(/\/+$/, "").split(/[/:]/).pop() ?? "";
  return part.trim() || "Pasta";
}

export type PendingItem = { uri: string; name: string; isFolder: boolean };

/** What was chosen to be copied or moved, waiting for the person to open the destination folder. */
export type Pending = { mode: "copy" | "move"; items: PendingItem[]; parentUri: string };

/** Whether an address is the folder itself or something inside it. */
export const isAtOrUnder = (uri: string, folderUri: string) => uri === folderUri || uri.startsWith(`${folderUri}/`);

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

function nameProblem(name: string, existing: string[], empty: string): string | null {
  const text = name.trim();
  if (!text) return empty;
  if (/[\\/:*?"<>|]/.test(text)) return 'O nome não pode ter / \\ : * ? " < > |';
  if (text === "." || text === "..") return "Escolha outro nome";
  if (existing.some((item) => sameName(item, text))) return "Já existe um item com este nome aqui";
  return null;
}

/** Why a new folder cannot take this name, in the person's words; null when it can. */
export const folderNameProblem = (name: string, existing: string[]) => nameProblem(name, existing, "Escreva um nome para a pasta");

/** Why an item cannot be renamed to this; null when it can. Its own current name never counts as taken. */
export function renameProblem(name: string, current: string, existing: string[]): string | null {
  return nameProblem(name, existing.filter((item) => item !== current), "Escreva um nome");
}

/** Why the chosen items cannot be pasted into this folder; null when they can. Nothing is ever overwritten. */
export function pasteProblem(pending: Pending, destination: string, destNames: string[]): string | null {
  const destUri = trimSlash(destination);
  for (const item of pending.items) {
    const source = trimSlash(item.uri);
    if (item.isFolder && (destUri === source || destUri.startsWith(`${source}/`) || destUri.startsWith(`${source}%2F`))) {
      return "Uma pasta não pode ir para dentro dela mesma";
    }
  }
  if (pending.mode === "move" && destUri === trimSlash(pending.parentUri)) {
    return pending.items.length > 1 ? "Estes itens já estão nesta pasta" : "Este item já está nesta pasta";
  }
  const taken = pending.items.find((item) => destNames.some((name) => sameName(name, item.name)));
  if (taken) return pending.items.length > 1 ? `Já existe um item chamado ${taken.name} nesta pasta` : "Já existe um item com este nome nesta pasta";
  return null;
}

/** How a group of chosen items is named in a sentence: its own name when it is one, the count otherwise. */
export const itemsLabel = (items: { name: string }[]) => (items.length === 1 ? (items[0]?.name ?? "") : `${items.length} itens`);

/** The title of a folder while items are being selected. */
export function selectionTitle(count: number): string {
  if (count === 0) return "Selecionar itens";
  return count === 1 ? "1 selecionado" : `${count} selecionados`;
}

/** The selection after a tap on an item: in if it was out, out if it was in. */
export const toggleSelected = (selected: string[], uri: string) =>
  selected.includes(uri) ? selected.filter((item) => item !== uri) : [...selected, uri];
