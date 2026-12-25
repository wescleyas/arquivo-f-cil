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
  /** For a photo or a video, the address its small picture is drawn from. */
  preview?: string;
  /** Changes whenever the file's size or date does; missing when a reading cannot tell without opening the file. */
  stamp?: string;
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

/**
 * The shortcuts of the phone's memory: the whole memory first, then each standard folder that exists on this phone
 * and any other shortcut found on it, in alphabetical order of the names shown.
 */
export function phonePlaces(rootUri: string, folderNames: string[], others: Place[] = []): Place[] {
  const root = trimSlash(rootUri);
  const places: Place[] = [];
  for (const [key, label, folder] of standardFolders) {
    const found = folderNames.find((name) => name.toLowerCase() === folder.toLowerCase());
    if (found) places.push({ key, label, uri: `${root}/${encodeURIComponent(found)}` });
  }
  // One shortcut per name: the first place found for it wins.
  for (const place of others) {
    if (!places.some((item) => item.key === place.key)) places.push(place);
  }
  return [{ key: "root", label: "Memória interna", uri: root }, ...places.sort((a, b) => byName.compare(a.label, b.label))];
}

// Where WhatsApp keeps what it receives and sends: since Android 11 inside Android/media, before that at the top.
const whatsappFolders: [key: string, label: string, path: string[]][] = [
  ["whatsapp", "WhatsApp", ["Android", "media", "com.whatsapp", "WhatsApp", "Media"]],
  ["whatsapp", "WhatsApp", ["WhatsApp", "Media"]],
  ["whatsapp-business", "WhatsApp Business", ["Android", "media", "com.whatsapp.w4b", "WhatsApp Business", "Media"]],
  ["whatsapp-business", "WhatsApp Business", ["WhatsApp Business", "Media"]],
];

/** The places WhatsApp may keep its photos, videos and documents on a phone, newest layout first; not all exist. */
export const whatsappPlaces = (rootUri: string): Place[] =>
  whatsappFolders.map(([key, label, path]) => ({ key, label, uri: `${trimSlash(rootUri)}/${path.map(encodeURIComponent).join("/")}` }));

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
  // WhatsApp keeps voice messages as opus and older recordings as amr.
  opus: "audio", amr: "audio",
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
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4", flac: "audio/flac", opus: "audio/ogg", amr: "audio/amr",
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

// One comparer for the whole app: building one per comparison makes a folder of thousands of files slow to open.
const byName = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

/** Folders first, then names in alphabetical order, as people read them: capitals and accents apart, Foto 2 before Foto 10. */
export function sortEntries<T extends { name: string; isFolder: boolean }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => {
    if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
    return byName.compare(a.name, b.name);
  });
}

/**
 * A new reading of a folder with every item that did not change taken from the reading before, and that reading
 * itself when nothing changed, so the screen draws again only what is different.
 */
export function keepKnown(previous: Entry[] | undefined, next: Entry[]): Entry[] {
  if (!previous) return next;
  const known = new Map(previous.map((entry) => [entry.uri, entry]));
  let same = previous.length === next.length;
  const merged = next.map((entry, index) => {
    const old = known.get(entry.uri);
    const unchanged =
      old != null && old.isFolder === entry.isFolder && (entry.isFolder || (entry.stamp !== undefined && entry.stamp === old.stamp));
    const kept = unchanged ? old : entry;
    if (kept !== previous[index]) same = false;
    return kept;
  });
  return same ? previous : merged;
}

/** Whether a file shows its own picture in place of an icon: photos and videos do. */
export function hasPreview(name: string): boolean {
  const kind = kindOf(name);
  return kind === "image" || kind === "video";
}

/** The photos and videos of a folder, in the order the folder shows them: what the viewer walks through. */
export const mediaOf = <T extends { name: string; isFolder: boolean }>(entries: T[]): T[] =>
  entries.filter((entry) => !entry.isFolder && hasPreview(entry.name));

/** Where the viewer stands among the photos and videos of a folder, as people say it. */
export const viewerPosition = (index: number, total: number) => `${index + 1} de ${total}`;

/**
 * Where the viewer stands after its folder changed. It stays on the same file; when that file is gone and exactly
 * one new one came, it was renamed and the viewer follows it; otherwise it stays in place, within what is left.
 */
export function followIndex(previous: string[], next: string[], at: number): number {
  const current = previous[at];
  const same = current === undefined ? -1 : next.indexOf(current);
  if (same >= 0) return same;
  const before = new Set(previous);
  const fresh = next.filter((uri) => !before.has(uri));
  const renamed = fresh.length === 1 && next.length === previous.length ? next.indexOf(fresh[0] ?? "") : -1;
  return renamed >= 0 ? renamed : Math.max(0, Math.min(at, next.length - 1));
}

const kindNames: Record<Kind, string> = {
  folder: "Pasta", image: "Imagem", audio: "Áudio", video: "Vídeo", pdf: "PDF", archive: "Arquivo compactado", doc: "Documento",
};

/** The kind of an item in words, with its extension when it has one: "Imagem (JPG)". */
export function kindLabel(name: string, isFolder = false): string {
  const kind = kindOf(name, isFolder);
  const extension = isFolder ? "" : extensionOf(name).toUpperCase();
  return extension && extension !== kindNames[kind].toUpperCase() ? `${kindNames[kind]} (${extension})` : kindNames[kind];
}

/** A date with its time, as people write it: 25/12/2026 18:44. */
export function longDate(time: number): string {
  const date = new Date(time);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()} ${two(date.getHours())}:${two(date.getMinutes())}`;
}

/** Where a folder sits, read from the memory down: "Memória interna › Imagens › Viagem". */
export function locationLabel(folderUri: string, rootUri: string | null): string {
  const read = (uri: string) => {
    try {
      return decodeURIComponent(uri);
    } catch {
      return uri;
    }
  };
  const folder = trimSlash(read(folderUri));
  const root = rootUri ? trimSlash(read(rootUri)) : null;
  const inside = root !== null && isAtOrUnder(folder, root);
  const rest = (inside ? folder.slice(root.length) : folder.replace(/^[a-z]+:\/\//i, "")).split("/").filter(Boolean);
  return [...(inside ? ["Memória interna"] : []), ...rest].join(" › ");
}

/** What a folder holds: the items seen when it is opened and, when it was measured, the space everything in it takes. */
export type FolderStats = { items: number; size: number | null };

/** How many items a folder holds, in words. */
export function countLabel(items: number): string {
  if (items <= 0) return "Vazia";
  return items === 1 ? "1 item" : `${items} itens`;
}

/** A folder's line under its name: the space it takes with its number of items, or the number alone. */
export const statsLabel = (stats: FolderStats) =>
  stats.size === null ? countLabel(stats.items) : `${formatBytes(stats.size)} (${stats.items})`;

export const isZip = (name: string) => extensionOf(name) === "zip";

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

/** The first free name in a folder: the name itself, then "name (2)", "name (3)"… */
export function freeName(name: string, existing: string[]): string {
  let candidate = name;
  for (let number = 2; existing.some((item) => sameName(item, candidate)); number += 1) candidate = `${name} (${number})`;
  return candidate;
}

/** Where a zip's contents go: the new folder, the entries worth taking and how much of each path the folder replaces. */
export type Extraction = {
  folder: string;
  /** The zip's own entry names to take out, as the zip writes them. */
  entries: string[];
  /** How many leading characters of each entry the new folder stands for. */
  strip: number;
  files: number;
};

// What computers leave inside zips that nobody asked for.
const junkNames = new Set([".ds_store", "thumbs.db", "desktop.ini"]);

function worthTaking(path: string): boolean {
  if (path.startsWith("/") || /^[a-z]:/i.test(path)) return false;
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 0) return false;
  return !parts.some((part) => part === ".." || part === "__MACOSX" || part.startsWith("._") || junkNames.has(part.toLowerCase()));
}

/**
 * Plans the extraction of a zip into the folder it sits in. Everything goes into one new folder, never loose and
 * never over something that exists: a zip that already holds a single folder becomes that folder, any other becomes
 * a folder with the zip's name. Leftovers of other systems and paths that point outside stay behind.
 * Null when nothing in the zip is worth taking.
 */
export function planExtraction(zipName: string, entryNames: string[], existing: string[]): Extraction | null {
  const kept = entryNames
    .map((name) => ({ name, path: name.replace(/\\/g, "/") }))
    .filter((entry) => worthTaking(entry.path));
  const files = kept.filter((entry) => !entry.path.endsWith("/"));
  if (files.length === 0) return null;
  const tops = new Set(kept.map((entry) => entry.path.split("/")[0] ?? ""));
  const top = tops.size === 1 ? [...tops][0] : undefined;
  // One folder holding everything: it is the result, not a folder inside another with the same content.
  const wrapped = top !== undefined && files.every((entry) => entry.path.startsWith(`${top}/`));
  const dot = zipName.lastIndexOf(".");
  const base = (wrapped ? top : dot > 0 ? zipName.slice(0, dot) : zipName).trim().replace(/[\\/:*?"<>|]/g, "-") || "Arquivos extraídos";
  const strip = wrapped ? top.length + 1 : 0;
  return {
    folder: freeName(base, existing),
    entries: kept.filter((entry) => entry.path.length > strip).map((entry) => entry.name),
    strip,
    files: files.length,
  };
}
