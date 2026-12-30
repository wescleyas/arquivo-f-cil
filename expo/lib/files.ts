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

/** A shortcut on the home screen; `collection` names what it opens when that is not simply its folder. */
export type Place = { key: string; label: string; uri: string; collection?: string };

// The folders every Android phone has, under the names people call them.
const standardFolders: [key: string, label: string, folder: string][] = [
  ["download", "Downloads", "Download"],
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
    // Documents is always there: it gathers the documents of the whole memory, wherever they were saved.
    if (key === "documents") places.push({ key, label, uri: `${root}/${encodeURIComponent(found ?? folder)}`, collection: "documents" });
    else if (found) places.push({ key, label, uri: `${root}/${encodeURIComponent(found)}` });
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

/** What a gathering shows: one kind of file, or the files changed last. */
export type Show = "image" | "video" | "docs" | "recent";

/** Files gathered from one or more folders, however deep they sit, instead of one folder's own items. */
export type Collection = { key: string; label: string; show: Show; roots: string[] };

// Each gathering, the kind it shows and the places it may be read from; not every place exists on every phone.
const collectionList: [key: string, label: string, show: Show, paths: string[][]][] = [
  ["images-camera", "Câmera", "image", [["DCIM", "Camera"]]],
  ["images-download", "Download", "image", [["Download"]]],
  ["images-instagram", "Instagram", "image", [["Pictures", "Instagram"], ["DCIM", "Instagram"]]],
  ["images-screenshots", "Screenshots", "image", [["Pictures", "Screenshots"], ["DCIM", "Screenshots"]]],
  ["videos-camera", "Câmera", "video", [["DCIM", "Camera"]]],
  ["documents", "Documentos", "docs", [[]]],
  ["recent", "Recentes", "recent", [[]]],
];

function collectionAt([key, label, show, paths]: (typeof collectionList)[number], rootUri: string): Collection {
  const root = trimSlash(rootUri);
  return { key, label, show, roots: paths.map((path) => [root, ...path.map(encodeURIComponent)].join("/")) };
}

/** A gathering by its key, on the phone's memory; null when there is none by that name. */
export function collectionOf(key: string, rootUri: string): Collection | null {
  const found = collectionList.find((item) => item[0] === key);
  return found ? collectionAt(found, rootUri) : null;
}

// The standard folders that lead with gatherings of their kind, taken from elsewhere in the memory.
const pinnedIn: Record<string, string> = { pictures: "images-", movies: "videos-" };

/** The gatherings shown at the top of a folder: Pictures leads with the camera, downloads and so on; Movies with the camera's videos. */
export function pinnedCollections(folderUri: string, rootUri: string): Collection[] {
  const root = trimSlash(rootUri);
  const folder = trimSlash(folderUri);
  if (!folder.startsWith(`${root}/`)) return [];
  const prefix = pinnedIn[decodeText(folder.slice(root.length + 1)).toLowerCase()];
  if (!prefix) return [];
  return collectionList
    .filter((item) => item[0].startsWith(prefix))
    .map((item) => collectionAt(item, root))
    .sort((a, b) => byName.compare(a.label, b.label));
}

// Folders of the phone's own that another shortcut already stands for: WhatsApp keeps nothing in Pictures any more.
const setAside: Record<string, string[]> = { pictures: ["whatsapp"] };

/** The names a standard folder leaves out while they hold nothing: its shortcut on the home screen is the way in. */
export function setAsideNames(folderUri: string, rootUri: string): string[] {
  const root = trimSlash(rootUri);
  const folder = trimSlash(folderUri);
  if (!folder.startsWith(`${root}/`)) return [];
  return setAside[decodeText(folder.slice(root.length + 1)).toLowerCase()] ?? [];
}

/** Whether a folder is one its parent leaves out while empty. */
export const isSetAside = (name: string, names: string[]) => names.includes(name.trim().toLowerCase());

/**
 * What a folder screen draws: the folder's own items with its gatherings among its folders, in alphabetical
 * order, so a gathering sits and looks like any other folder. The files follow as they came.
 */
export function withPins<T extends { name: string; isFolder: boolean }>(entries: T[], pins: Collection[]): (T | Collection)[] {
  if (pins.length === 0) return entries;
  const files = entries.filter((entry) => !entry.isFolder);
  const folders: (T | Collection)[] = [...entries.filter((entry) => entry.isFolder), ...pins];
  const title = (item: T | Collection) => ("roots" in item ? item.label : item.name);
  return [...folders.sort((a, b) => byName.compare(title(a), title(b))), ...files];
}

/** Whether a line of a folder screen is a gathering rather than an item of the folder. */
export const isPin = (item: object): item is Collection => "roots" in item;

/** An address as plain text, so two spellings of the same place compare equal: a route hands addresses over decoded. */
export function plainAddress(uri: string): string {
  return trimSlash(decodeText(uri));
}

/** Where a file sits in a list, however its address was spelled on the way; -1 when it is not there. */
export function indexOfAddress(uris: string[], uri: string | undefined): number {
  if (uri === undefined) return -1;
  const exact = uris.indexOf(uri);
  if (exact >= 0) return exact;
  const wanted = plainAddress(uri);
  return uris.findIndex((item) => plainAddress(item) === wanted);
}

function decodeText(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** The folder an item sits in. */
export function parentOf(uri: string): string {
  const address = trimSlash(uri);
  return address.slice(0, address.lastIndexOf("/"));
}

/** What a folder screen lists: a folder's own items, a gathering, or what a search finds under it. */
export type Source = { uri: string; collection?: string; query?: string };

export const sourceKey = (source: Source) => `${source.uri}|${source.collection ?? ""}|${source.query?.trim() ?? ""}`;

/** Whether a source lists files from many folders at once, so each one says where it sits. */
export const isSpread = (source: Source) => Boolean(source.collection) || Boolean(source.query?.trim());

/** How a folder's files are ordered; folders always come first, by name. */
export type Order = "name" | "date" | "size";

/** How a folder is listed: the order of its files and whether the system's hidden items show. */
export type Listing = { order: Order; hidden: boolean };

export const plainListing: Listing = { order: "name", hidden: false };

/** A name as it is compared in a search: no capitals, no accents. */
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Whether a name answers a search: it holds what was typed, capitals and accents apart. */
export function matchesName(name: string, query: string): boolean {
  const wanted = plain(query.trim());
  return wanted.length > 0 && plain(name).includes(wanted);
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

// What people call documents: texts, spreadsheets and presentations.
const docExtensions = ["pdf", "doc", "docx", "xls", "xlsx", "xlsm", "csv", "ppt", "pptx", "pps", "ppsx", "txt", "rtf", "odt", "ods", "odp"];

const extensionsOfKind = (kind: Kind) => Object.keys(extensions).filter((extension) => extensions[extension] === kind);

/** The file endings a gathering takes; none when it takes every file. */
export function extensionsShown(show: Show): string[] {
  if (show === "docs") return docExtensions;
  return show === "recent" ? [] : extensionsOfKind(show);
}

/** The kinds the home screen sums the memory by, in the order they are shown. */
export const spaceKinds = [
  { key: "image", label: "Fotos", extensions: extensionsOfKind("image") },
  { key: "video", label: "Vídeos", extensions: extensionsOfKind("video") },
  { key: "audio", label: "Áudios", extensions: extensionsOfKind("audio") },
  { key: "docs", label: "Documentos", extensions: docExtensions },
] as const;

/** The space each kind takes and how many files it has, in the order of `spaceKinds`. */
export type SpaceByKind = { sizes: number[]; counts: number[] };

/**
 * How the bar of the memory is divided: the share of the whole memory each kind takes, then the share of
 * everything else in use. The parts never add up to more than what is in use.
 */
export function spaceShares(sizes: number[], space: { free: number; total: number }): { kinds: number[]; other: number } {
  const used = usedShare(space);
  if (space.total <= 0) return { kinds: sizes.map(() => 0), other: 0 };
  const raw = sizes.map((size) => Math.max(0, size) / space.total);
  const sum = raw.reduce((total, share) => total + share, 0);
  const scale = sum > used && sum > 0 ? used / sum : 1;
  const kinds = raw.map((share) => share * scale);
  return { kinds, other: Math.max(0, used - kinds.reduce((total, share) => total + share, 0)) };
}

export function kindOf(name: string, isFolder = false): Kind {
  if (isFolder) return "folder";
  return extensions[extensionOf(name)] ?? "doc";
}

const mimes: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", heic: "image/heic",
  mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4", flac: "audio/flac", opus: "audio/ogg", amr: "audio/amr",
  mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm", mkv: "video/x-matroska",
  // Without its own type the phone does not know an installer is meant, and offers nothing that installs it.
  apk: "application/vnd.android.package-archive",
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

/** The time of day alone, for the line under a date: 18:04. */
/**
 * A name ready to be drawn on more than one line: a long name with no spaces is allowed to wrap after an underscore
 * or a dot inside it, never in the middle of a word or of its extension.
 */
export function breakable(name: string): string {
  const last = name.lastIndexOf(".");
  return name.replace(/[_.]/g, (mark, at: number) => (at === last || at === name.length - 1 ? mark : `${mark}\u200B`));
}

export function shortTime(time: number): string {
  const date = new Date(time);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(date.getHours())}:${two(date.getMinutes())}`;
}

export function shortDate(time: number): string {
  const date = new Date(time);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${two(date.getFullYear() % 100)}`;
}

// One comparer for the whole app: building one per comparison makes a folder of thousands of files slow to open.
const byName = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

type Sortable = { name: string; isFolder: boolean; details?: () => { size: number; modified: number | null } };

/**
 * Folders first, then names in alphabetical order, as people read them: capitals and accents apart, Foto 2 before
 * Foto 10. By date the newest file leads, by size the largest; folders stay in alphabetical order.
 */
export function sortEntries<T extends Sortable>(entries: T[], order: Order = "name"): T[] {
  const figure = (entry: T) => {
    if (order === "name" || entry.isFolder) return 0;
    try {
      const details = entry.details?.();
      return (order === "date" ? details?.modified : details?.size) ?? 0;
    } catch {
      return 0;
    }
  };
  return entries
    .map((entry) => ({ entry, figure: figure(entry) }))
    .sort((a, b) => {
      if (a.entry.isFolder !== b.entry.isFolder) return a.entry.isFolder ? -1 : 1;
      return b.figure - a.figure || byName.compare(a.entry.name, b.entry.name);
    })
    .map((item) => item.entry);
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
  stats.size === null || (stats.items <= 0 && stats.size <= 0) ? countLabel(stats.items) : `${formatBytes(stats.size)} (${stats.items})`;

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
export type Pending = { mode: "copy" | "move"; items: PendingItem[] };

/** Whether an address is the folder itself or something inside it. */
/** A change the app made to the memory: the count it took and the addresses it touched, null when nobody said which. */
export type Change = { version: number; where: string[] | null };

/**
 * Whether a folder measured when the count of changes was `since` may hold something else now: a change touched
 * something inside it, or the folder itself or one above it, or the record no longer says what changed.
 */
export function changedSince(changes: Change[], since: number, now: number, folderUri: string): boolean {
  if (since >= now) return false;
  const later = changes.filter((change) => change.version > since);
  // Every change since then must still be on record, each with its addresses.
  if (later.length < now - since) return true;
  const folder = plainAddress(folderUri);
  return later.some((change) => change.where === null || change.where.some((uri) => isAtOrUnder(plainAddress(uri), folder) || isAtOrUnder(folder, plainAddress(uri))));
}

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
  if (pending.mode === "move" && pending.items.some((item) => parentOf(item.uri) === destUri)) {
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

/** The folder, out of sight at the top of the memory, where deleted items wait until they are restored or the trash is emptied. */
export const TRASH_FOLDER = ".arquivo-facil-lixeira";

/** A deleted item waiting in the trash: where it sits now, where it came from and when it was deleted. */
export type Trashed = { id: string; uri: string; name: string; isFolder: boolean; from: string; at: number };

/** The name a deleted item is kept under: the moment it was deleted, and a number when several go at once. */
export const trashId = (now: number, taken: string[]) => freeName(String(now), taken).replace(/ \((\d+)\)$/, "-$1");

/** When an item went to the trash, read from the name it is kept under; 0 when the name tells nothing. */
export function trashedAt(id: string): number {
  const time = Number(id.split("-")[0]);
  return Number.isFinite(time) ? time : 0;
}

/** The line under a file that is listed away from its folder: its size and the folder it sits in. */
export const spreadLabel = (size: string | null, uri: string) => [size, nameFromUri(parentOf(uri))].filter(Boolean).join(" · ");

// ---- The cleaning tools: what they look for and what they suggest, never what they delete by themselves. ----

/** A file or folder a cleaning tool found. */
export type Finding = { uri: string; name: string; isFolder: boolean; size: number; modified: number | null; pixels?: number; preview?: string };

/** The findings that can be looked at before they are removed: the photos and videos, as the viewer takes them. */
export const findingsToView = (items: Finding[]): Entry[] =>
  items
    .filter((item) => !item.isFolder && hasPreview(item.name))
    .map((item) => ({
      uri: item.uri,
      name: item.name,
      isFolder: false,
      preview: item.preview ?? item.uri,
      details: () => ({ size: item.size, modified: item.modified }),
    }));

const MB = 1024 * 1024;
const DAY = 86_400_000;

/** The sizes the large-files tool filters by; the first is the smallest it ever looks for. */
export const sizeSteps = [
  { label: "50 MB", bytes: 50 * MB },
  { label: "100 MB", bytes: 100 * MB },
  { label: "500 MB", bytes: 500 * MB },
  { label: "1 GB", bytes: 1024 * MB },
] as const;

/** How long a file has gone without a change, for the large-files tool; 0 takes every date. */
export const ageSteps = [
  { label: "Qualquer data", days: 0 },
  { label: "3 meses", days: 90 },
  { label: "6 meses", days: 180 },
  { label: "1 ano", days: 365 },
] as const;

/** Whether a file is at least as large and as old as asked. A file with no date is never taken for old. */
export function isLargeAndOld(file: { size: number; modified: number | null }, minSize: number, days: number, now: number): boolean {
  if (file.size < minSize) return false;
  return days === 0 || (file.modified !== null && now - file.modified >= days * DAY);
}

/** Files with the same content, or photos that look alike. */
export type CopyGroup = { similar: boolean; items: Finding[] };

/**
 * The one worth keeping. Among photos that look alike: the one with the most pixels, then the heaviest, then the
 * oldest. Among exact copies, which differ in nothing else: the oldest, then the one with the shortest name.
 */
export function bestCopy(group: CopyGroup): number {
  const better = (a: Finding, b: Finding): number => {
    if (group.similar) {
      const pixels = (b.pixels ?? 0) - (a.pixels ?? 0);
      if (pixels !== 0) return pixels;
      if (b.size !== a.size) return b.size - a.size;
    }
    const age = (a.modified ?? Infinity) - (b.modified ?? Infinity);
    if (Number.isFinite(age) && age !== 0) return age;
    return a.name.length - b.name.length;
  };
  let best = 0;
  group.items.forEach((item, index) => {
    const current = group.items[best];
    if (current && better(item, current) < 0) best = index;
  });
  return best;
}

/** The copies that can go while the best one stays. */
export function spareCopies(group: CopyGroup): Finding[] {
  const best = bestCopy(group);
  return group.items.filter((_, index) => index !== best);
}

/** A group of copies in words. */
export const copiesLabel = (group: CopyGroup) =>
  group.similar ? `${group.items.length} fotos parecidas` : `${group.items.length} cópias iguais`;

/** The space a choice frees, with the number of items: "3 itens · 12 MB". */
export function freedLabel(items: { size: number }[]): string {
  const count = items.length === 1 ? "1 item" : `${items.length} itens`;
  return `${count} · ${formatBytes(items.reduce((total, item) => total + item.size, 0))}`;
}

/**
 * What the leftovers tool takes for temporary and what it never touches. `skip` are top folders it does not
 * enter: the apps' own folders and the trash. `keep` are the phone's own folders, never taken for empty.
 */
export const leftoverRules = {
  skip: ["Android", TRASH_FOLDER],
  keep: ["alarms", "audiobooks", "dcim", "documents", "download", "movies", "music", "notifications", "pictures", "podcasts", "recordings", "ringtones"],
  endings: ["tmp", "temp", "crdownload", "part", "partial"],
  files: [...junkNames],
  folders: [".tmp", "tmp", ".temp", "temp", ".cache", "cache", ".thumbnails"],
};

/** A leftover: a folder with no file in it, or something temporary a program left behind. */
export type Leftover = Finding & { kind: "empty" | "temp" };

type Listed = { uri: string; name: string; isFolder: boolean; size: number };

/**
 * The leftovers under a folder, as the phone finds them. A folder counts as empty when it holds no file however
 * deep, and only the topmost empty folder is told. `list` answers a folder's items, or null when it cannot be read.
 */
export function leftoversIn(rootUri: string, list: (uri: string) => Listed[] | null, rules = leftoverRules): Leftover[] {
  const found: Leftover[] = [];
  const deepSize = (uri: string): number =>
    (list(uri) ?? []).reduce((total, item) => total + (item.isFolder ? deepSize(item.uri) : item.size), 0);
  const visit = (uri: string, depth: number): boolean => {
    const children = list(uri);
    if (!children) return false;
    let bare = true;
    const bareInside: Listed[] = [];
    for (const child of children) {
      const lower = child.name.toLowerCase();
      if (!child.isFolder) {
        bare = false;
        if (rules.files.includes(lower) || rules.endings.includes(extensionOf(lower))) found.push({ ...child, modified: null, kind: "temp" });
        continue;
      }
      if (depth === 0 && rules.skip.includes(child.name)) bare = false;
      else if (rules.folders.includes(lower)) {
        bare = false;
        found.push({ ...child, size: deepSize(child.uri), modified: null, kind: "temp" });
      } else if (depth < 40 && visit(child.uri, depth + 1)) {
        if (depth > 0 || !rules.keep.includes(lower)) bareInside.push(child);
      } else bare = false;
    }
    if (bare && depth > 0) return true;
    for (const child of bareInside) found.push({ ...child, size: 0, modified: null, kind: "empty" });
    return false;
  };
  visit(trimSlash(rootUri), 0);
  return found;
}
