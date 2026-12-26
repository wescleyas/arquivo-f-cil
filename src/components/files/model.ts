export type Kind = "folder" | "image" | "doc" | "pdf" | "audio" | "video" | "archive";
export type Entry = {
  id: string;
  name: string;
  kind: Kind;
  parent: string;
  size: number;
  modified: number;
  favorite: boolean;
  trashed: boolean;
  opened: number;
  mime: string;
  content?: string;
  demo?: boolean;
};
export type Sort = "name" | "date" | "size" | "type";
export type Tab = "files" | "recent" | "favorites" | "trash";
export type ViewMode = "grid" | "list";
/** The id every top-level item has as its parent. */
export const ROOT = "root";
export function kindOf(name: string, mime = ""): Kind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (
    mime.startsWith("image/") ||
    ["jpg", "jpeg", "png", "webp", "gif", "svg", "heic"].includes(ext)
  )
    return "image";
  if (mime.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a"].includes(ext)) return "audio";
  if (mime.startsWith("video/") || ["mp4", "mov", "webm"].includes(ext)) return "video";
  if (ext === "pdf") return "pdf";
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return "archive";
  return "doc";
}
export function descendants(entries: Entry[], ids: string[]): Set<string> {
  const set = new Set(ids);
  let more = true;
  while (more) {
    more = false;
    for (const e of entries)
      if (set.has(e.parent) && !set.has(e.id)) {
        set.add(e.id);
        more = true;
      }
  }
  return set;
}
export function trashEntries(entries: Entry[], ids: string[], trashed: boolean): Entry[] {
  const all = descendants(entries, ids);
  return entries.map((e) => (all.has(e.id) ? { ...e, trashed } : e));
}
export function validDestination(entries: Entry[], ids: string[], destination: string): boolean {
  return (
    !descendants(entries, ids).has(destination) &&
    (destination === "root" ||
      entries.some((e) => e.id === destination && e.kind === "folder" && !e.trashed))
  );
}
export function visibleEntries(
  entries: Entry[],
  tab: string,
  parent: string,
  query: string,
  kind: string,
  sort: string,
): Entry[] {
  return entries
    .filter((e) => {
      if (tab === "trash" ? !e.trashed : e.trashed) return false;
      if (tab === "favorites" && !e.favorite) return false;
      if (tab === "recent" && !e.opened) return false;
      if (tab === "files" && !query && !kind && e.parent !== parent) return false;
      if (query && !e.name.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR")))
        return false;
      return !kind || e.kind === kind;
    })
    .sort((a, b) => {
      if (tab === "recent") return b.opened - a.opened;
      if (a.kind === "folder" && b.kind !== "folder") return -1;
      if (a.kind !== "folder" && b.kind === "folder") return 1;
      if (sort === "date") return b.modified - a.modified;
      if (sort === "size") return b.size - a.size;
      if (sort === "type")
        return a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, "pt-BR");
      return a.name.localeCompare(b.name, "pt-BR");
    });
}
export function bytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1048576) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / 1048576).toFixed(1)} MB`;
}
/** A new folder or imported file, with the fields every fresh item starts with. */
export function createEntry(
  fields: Pick<Entry, "id" | "name" | "kind" | "parent" | "modified"> &
    Partial<Pick<Entry, "size" | "mime">>,
): Entry {
  return { size: 0, mime: "", ...fields, favorite: false, trashed: false, opened: 0 };
}
/** Why an item cannot take this name inside a folder; null when it can. */
export function nameProblem(
  entries: Entry[],
  name: string,
  parent: string,
  exceptId?: string,
): string | null {
  if (!name || /[\\/]/.test(name)) return "Informe um nome válido, sem barras.";
  if (
    entries.some((e) => e.parent === parent && !e.trashed && e.name === name && e.id !== exceptId)
  )
    return "Já existe um item com este nome.";
  return null;
}
/** The name a copy takes in its folder: the same one when free, otherwise "nome (cópia)", "nome (cópia 2)"… */
export function copyName(entry: Entry, parent: string, entries: Entry[], created: Entry[]): string {
  const taken = (name: string, ignoreTrashed: boolean) =>
    entries.some((x) => x.parent === parent && x.name === name && !(ignoreTrashed && x.trashed)) ||
    created.some((x) => x.parent === parent && x.name === name);
  if (!taken(entry.name, true)) return entry.name;
  const dot = entry.kind === "folder" ? -1 : entry.name.lastIndexOf(".");
  const base = dot > 0 ? entry.name.slice(0, dot) : entry.name;
  const ext = dot > 0 ? entry.name.slice(dot) : "";
  let name = `${base} (cópia)${ext}`;
  let n = 2;
  while (taken(name, false)) name = `${base} (cópia ${n++})${ext}`;
  return name;
}
/** The copies to create for the chosen items and everything inside them, each beside the item it comes from. */
export function planCopies(
  entries: Entry[],
  ids: string[],
  destination: string,
  makeId: () => string,
  now: number,
): { source: Entry; copy: Entry }[] {
  const included = descendants(entries, ids);
  const sources = entries.filter((e) => included.has(e.id));
  const newIds = new Map(sources.map((e) => [e.id, makeId()]));
  const created: Entry[] = [];
  return sources.map((source) => {
    const parent = ids.includes(source.id)
      ? destination
      : (newIds.get(source.parent) ?? destination);
    const copy: Entry = {
      ...source,
      id: newIds.get(source.id) ?? makeId(),
      parent,
      name: copyName(source, parent, entries, created),
      modified: now,
      opened: 0,
    };
    created.push(copy);
    return { source, copy };
  });
}
/** Whether moving the items would put two items with the same name in the destination. */
export function moveConflict(entries: Entry[], ids: string[], destination: string): boolean {
  return entries.some(
    (e) =>
      ids.includes(e.id) &&
      entries.some(
        (x) => !ids.includes(x.id) && !x.trashed && x.parent === destination && x.name === e.name,
      ),
  );
}
/** The folders from the top level down to the open one. */
export function breadcrumb(entries: Entry[], folder: Entry | undefined): Entry[] {
  const crumbs: Entry[] = [];
  const seen = new Set<string>();
  let current = folder;
  while (current && !seen.has(current.id)) {
    crumbs.unshift(current);
    seen.add(current.id);
    const parent = current.parent;
    current = entries.find((e) => e.id === parent);
  }
  return crumbs;
}
/** Puts one field back to what it was in an earlier copy of the items, for Undo. */
export function restoreField(
  entries: Entry[],
  earlier: Entry[],
  field: "favorite" | "trashed",
): Entry[] {
  return entries.map((e) => {
    const old = earlier.find((x) => x.id === e.id);
    return old ? { ...e, [field]: old[field] } : e;
  });
}
const textExtensions = ["txt", "md", "json", "csv", "log", "xml", "html", "css", "js"];
/** Whether the quick viewer can show the file as text. */
export function isTextFile(entry: Entry): boolean {
  return (
    entry.kind === "doc" &&
    (entry.mime.startsWith("text/") ||
      textExtensions.includes(entry.name.split(".").pop()?.toLowerCase() ?? ""))
  );
}
/** The figures every part of the screen shows about the items, counted in one pass over them. */
export type Tally = {
  /** How many live items each folder holds directly, by the folder's id. */
  children: Map<string, number>;
  /** How many live items there are of each kind. */
  kinds: Partial<Record<Kind, number>>;
  favorites: number;
  files: number;
  /** The size of every live file, added up. */
  size: number;
};
export function tally(entries: Entry[]): Tally {
  const result: Tally = { children: new Map(), kinds: {}, favorites: 0, files: 0, size: 0 };
  for (const e of entries) {
    if (e.trashed) continue;
    result.children.set(e.parent, (result.children.get(e.parent) ?? 0) + 1);
    result.kinds[e.kind] = (result.kinds[e.kind] ?? 0) + 1;
    if (e.favorite) result.favorites += 1;
    if (e.kind !== "folder") {
      result.files += 1;
      result.size += e.size;
    }
  }
  return result;
}
export const liveFiles = (entries: Entry[]) =>
  entries.filter((e) => e.kind !== "folder" && !e.trashed);
export const parentName = (entries: Entry[], entry: Entry) =>
  entries.find((e) => e.id === entry.parent)?.name ?? "Meu espaço";
