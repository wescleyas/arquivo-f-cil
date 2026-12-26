// The trash: what is deleted moves to a folder kept out of sight at the top of the phone's memory, each item
// beside a note of where it came from, until it is restored or the trash is emptied. The phone itself has none.
import { Directory, File } from "expo-file-system";

import { deleteEntry, isExample, listFolder, phoneRoot } from "./device-files";
import { exampleAttach, exampleCreateFolder, exampleDetach, exampleHas, exampleRename } from "./example-files";
import { freeName, isAtOrUnder, nameFromUri, parentOf, TRASH_FOLDER, trashedAt, trashId, trimSlash, type Entry, type Trashed } from "./files";

const everything = { order: "name", hidden: true } as const;

/** The address of the trash; null when the phone's memory cannot be browsed. */
export function trashUri(): string | null {
  const root = phoneRoot();
  return root ? `${trimSlash(root)}/${TRASH_FOLDER}` : null;
}

/** Whether an item already sits in the trash, where deleting it is for good. */
export function isInTrash(uri: string): boolean {
  const trash = trashUri();
  return trash !== null && isAtOrUnder(uri, trash);
}

// Where each item of the example's trash came from; on the phone a note beside the item says it.
const exampleOrigins = new Map<string, string>();

const noteOf = (trash: string, id: string) => `${trash}/${id}.origem`;

function makeFolder(parentUri: string, name: string) {
  if (isExample) {
    if (!exampleHas(`${parentUri}/${name}`)) exampleCreateFolder(parentUri, name);
    return;
  }
  const folder = new Directory(`${parentUri}/${encodeURIComponent(name)}`);
  if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
}

function moveInto(item: { uri: string; name: string; isFolder: boolean }, destUri: string) {
  if (isExample) {
    exampleAttach(item, parentOf(item.uri), destUri);
    exampleDetach(item.uri, parentOf(item.uri));
    return;
  }
  (item.isFolder ? new Directory(item.uri) : new File(item.uri)).move(new Directory(destUri));
}

/**
 * Sends an item to the trash and answers how to find it there; an item already in the trash is deleted for good
 * and answers null. Throws when the place refuses changes.
 */
export function trashEntry(entry: Entry): Trashed | null {
  const root = phoneRoot();
  const trash = trashUri();
  if (!root || !trash || isAtOrUnder(entry.uri, trash)) {
    deleteEntry(entry);
    return null;
  }
  makeFolder(trimSlash(root), TRASH_FOLDER);
  const taken = listFolder(trash, everything).map((item) => item.name);
  const at = Date.now();
  const id = trashId(at, taken);
  const from = parentOf(entry.uri);
  makeFolder(trash, id);
  if (isExample) exampleOrigins.set(id, from);
  else {
    const note = new File(noteOf(trash, id));
    if (!note.exists) note.create();
    note.write(from);
  }
  try {
    moveInto(entry, `${trash}/${id}`);
  } catch (error) {
    forget(trash, id);
    throw error;
  }
  const name = isExample ? entry.name : encodeURIComponent(entry.name);
  return { id, uri: `${trash}/${id}/${name}`, name: entry.name, isFolder: entry.isFolder, from, at };
}

function forget(trash: string, id: string) {
  try {
    deleteEntry({ uri: `${trash}/${id}`, isFolder: true });
  } catch {
    // An empty folder left behind is cleared when the trash is emptied.
  }
  if (isExample) {
    exampleOrigins.delete(id);
    return;
  }
  try {
    const note = new File(noteOf(trash, id));
    if (note.exists) note.delete();
  } catch {
    // The note alone shows nothing in the trash.
  }
}

/** What waits in the trash, the last deleted first. */
export function listTrash(): Trashed[] {
  const root = phoneRoot();
  const trash = trashUri();
  if (!root || !trash) return [];
  let kept: Entry[];
  try {
    kept = listFolder(trash, everything).filter((item) => item.isFolder);
  } catch {
    return [];
  }
  const items: Trashed[] = [];
  for (const folder of kept) {
    try {
      const item = listFolder(folder.uri, everything)[0];
      if (!item) continue;
      let from = root;
      if (isExample) from = exampleOrigins.get(folder.name) ?? root;
      else {
        const note = new File(noteOf(trash, folder.name));
        if (note.exists) from = note.textSync().trim() || root;
      }
      items.push({ id: folder.name, uri: item.uri, name: item.name, isFolder: item.isFolder, from, at: trashedAt(folder.name) });
    } catch {
      // An item that cannot be read stays out of the list.
    }
  }
  return items.sort((a, b) => b.at - a.at);
}

/**
 * Puts an item of the trash back where it came from, making that folder again if it is gone. Nothing is ever
 * overwritten: when its name was taken meanwhile it comes back as "name (2)". Answers the folder it went to.
 */
export function restoreTrashed(item: Trashed): string {
  const trash = trashUri();
  if (!trash) throw new Error("unavailable");
  if (isExample ? !exampleHas(item.from) : !new Directory(item.from).exists) {
    // The folder it came from is gone: it is made again, with the folders above it.
    if (isExample) {
      const missing: string[] = [];
      for (let uri = item.from; !exampleHas(uri) && uri.includes("/"); uri = parentOf(uri)) missing.unshift(uri);
      for (const uri of missing) exampleCreateFolder(parentOf(uri), nameFromUri(uri));
    } else new Directory(item.from).create({ intermediates: true, idempotent: true });
  }
  const name = freeName(item.name, listFolder(item.from, everything).map((entry) => entry.name));
  let uri = item.uri;
  if (name !== item.name) {
    const folder = parentOf(item.uri);
    if (isExample) exampleRename(item.uri, folder, name);
    else (item.isFolder ? new Directory(item.uri) : new File(item.uri)).rename(name);
    uri = `${folder}/${isExample ? name : encodeURIComponent(name)}`;
  }
  moveInto({ uri, name, isFolder: item.isFolder }, item.from);
  forget(trash, item.id);
  return item.from;
}

/** Deletes an item of the trash for good. */
export function purgeTrashed(item: Trashed): void {
  const trash = trashUri();
  if (!trash) return;
  deleteEntry({ uri: `${trash}/${item.id}`, isFolder: true });
  forget(trash, item.id);
}

/** Deletes everything in the trash for good. */
export function emptyTrash(): void {
  const trash = trashUri();
  if (!trash) return;
  if (isExample ? exampleHas(trash) : new Directory(trash).exists) deleteEntry({ uri: trash, isFolder: true });
  exampleOrigins.clear();
}
