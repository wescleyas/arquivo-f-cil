// The trash: what is deleted moves to a folder kept out of sight at the top of the phone's memory, each item
// beside a note of where it came from, until it is restored or the trash is emptied. The phone itself has none.
// On the phone every step is done by the app's own Android part, away from the screen: the general file functions
// refuse to create anything in a place that does not exist yet, which is how a trash starts.
import { emptyTrashAt, listTrashAt, moveItemTo, moveToTrashAt, removePathsAt, trashAvailable } from "@/modules/storage-volumes";

import { deleteEntry, isExample, listFolder, pathOf, phoneRoot, uriOf } from "./device-files";
import { exampleAttach, exampleCreateFolder, exampleDetach, exampleHas, exampleRename } from "./example-files";
import { freeName, isAtOrUnder, nameFromUri, parentOf, TRASH_FOLDER, trashedAt, trashId, trimSlash, type Entry, type Trashed } from "./files";

const everything = { order: "name", hidden: true } as const;

type Item = { uri: string; name: string; isFolder: boolean };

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

function exampleTrash(entry: Item, trash: string, root: string): Trashed {
  if (!exampleHas(trash)) exampleCreateFolder(trimSlash(root), TRASH_FOLDER);
  const at = Date.now();
  const id = trashId(at, listFolder(trash, everything).map((item) => item.name));
  const from = parentOf(entry.uri);
  exampleCreateFolder(trash, id);
  exampleOrigins.set(id, from);
  exampleAttach(entry, from, `${trash}/${id}`);
  exampleDetach(entry.uri, from);
  return { id, uri: `${trash}/${id}/${entry.name}`, name: entry.name, isFolder: entry.isFolder, from, at };
}

/** Deletes for good, wherever the items sit. Answers the ones that went. */
async function erase<T extends Item>(items: T[]): Promise<T[]> {
  if (items.length === 0) return [];
  if (!isExample && trashAvailable) {
    await removePathsAt(items.map((item) => pathOf(item.uri)));
    return items;
  }
  return items.filter((item) => {
    try {
      deleteEntry(item);
      return true;
    } catch {
      return false;
    }
  });
}

/**
 * Sends items to the trash. Answers the ones that went (`done`) and how to find them there (`kept`); what already
 * sat in the trash is deleted for good and is not kept. Rejects when this install cannot keep a trash.
 */
export async function trashEntries<T extends Item>(entries: T[]): Promise<{ done: T[]; kept: Trashed[] }> {
  const root = phoneRoot();
  const trash = trashUri();
  const gone = !root || !trash ? entries : entries.filter((entry) => isAtOrUnder(entry.uri, trash));
  const done = await erase(gone);
  const moving = entries.filter((entry) => !gone.includes(entry));
  if (!root || !trash || moving.length === 0) return { done, kept: [] };
  const kept: Trashed[] = [];
  if (isExample) {
    for (const entry of moving) {
      try {
        kept.push(exampleTrash(entry, trash, root));
        done.push(entry);
      } catch {
        // Counted as not deleted.
      }
    }
    return { done, kept };
  }
  if (!trashAvailable) throw new Error("unavailable");
  const at = Date.now();
  const origins = moving.map((entry) => parentOf(entry.uri));
  const ids = await moveToTrashAt(pathOf(trash), moving.map((entry) => pathOf(entry.uri)), origins, at);
  moving.forEach((entry, index) => {
    const id = ids[index];
    if (!id) return;
    done.push(entry);
    kept.push({
      id,
      uri: `${trash}/${id}/${encodeURIComponent(entry.name)}`,
      name: entry.name,
      isFolder: entry.isFolder,
      from: origins[index] ?? root,
      at,
    });
  });
  return { done, kept };
}

/** What waits in the trash, the last deleted first. */
export async function listTrash(): Promise<Trashed[]> {
  const root = phoneRoot();
  const trash = trashUri();
  if (!root || !trash) return [];
  const items: Trashed[] = [];
  if (isExample) {
    if (!exampleHas(trash)) return [];
    for (const folder of listFolder(trash, everything).filter((item) => item.isFolder)) {
      const item = listFolder(folder.uri, everything)[0];
      if (item) items.push({ id: folder.name, uri: item.uri, name: item.name, isFolder: item.isFolder, from: exampleOrigins.get(folder.name) ?? root, at: trashedAt(folder.name) });
    }
  } else {
    if (!trashAvailable) return [];
    try {
      const { ids, paths, folders, origins } = await listTrashAt(pathOf(trash));
      ids.forEach((id, index) => {
        const path = paths[index];
        if (!path) return;
        items.push({ id, uri: uriOf(path), name: path.slice(path.lastIndexOf("/") + 1), isFolder: folders[index] ?? false, from: origins[index] || root, at: trashedAt(id) });
      });
    } catch {
      return [];
    }
  }
  return items.sort((a, b) => b.at - a.at);
}

async function forget(trash: string, ids: string[]) {
  if (isExample) {
    for (const id of ids) {
      if (exampleHas(`${trash}/${id}`)) exampleDetach(`${trash}/${id}`, trash);
      exampleOrigins.delete(id);
    }
    return;
  }
  const base = pathOf(trash);
  await removePathsAt(ids.flatMap((id) => [`${base}/${id}`, `${base}/${id}.origem`]));
}

/**
 * Puts an item of the trash back where it came from, making that folder again if it is gone. Nothing is ever
 * overwritten: when its name was taken meanwhile it comes back as "name (2)". Answers the folder it went to.
 */
export async function restoreTrashed(item: Trashed): Promise<string> {
  const trash = trashUri();
  if (!trash) throw new Error("unavailable");
  if (isExample) {
    // The folder it came from may be gone: it is made again, with the folders above it.
    const missing: string[] = [];
    for (let uri = item.from; !exampleHas(uri) && uri.includes("/"); uri = parentOf(uri)) missing.unshift(uri);
    for (const uri of missing) exampleCreateFolder(parentOf(uri), nameFromUri(uri));
    const name = freeName(item.name, listFolder(item.from, everything).map((entry) => entry.name));
    const folder = parentOf(item.uri);
    if (name !== item.name) exampleRename(item.uri, folder, name);
    exampleAttach({ uri: `${folder}/${name}`, name, isFolder: item.isFolder }, folder, item.from);
  } else {
    if (!trashAvailable) throw new Error("unavailable");
    await moveItemTo(pathOf(item.uri), pathOf(item.from), item.name);
  }
  await forget(trash, [item.id]);
  return item.from;
}

/** Deletes items of the trash for good. */
export async function purgeTrashed(items: Trashed[]): Promise<void> {
  const trash = trashUri();
  if (!trash || items.length === 0) return;
  await forget(trash, items.map((item) => item.id));
}

/** Deletes everything in the trash for good. */
export async function emptyTrash(): Promise<void> {
  const trash = trashUri();
  if (!trash) return;
  if (isExample) {
    if (exampleHas(trash)) exampleDetach(trash, parentOf(trash));
    exampleOrigins.clear();
    return;
  }
  await emptyTrashAt(pathOf(trash));
}
