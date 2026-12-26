// Where the file manager keeps its data in the browser: the item list and preferences in localStorage,
// the imported file contents in IndexedDB. Call these only from effects or user actions.
import { demoImage } from "./demo";
import type { Entry, ViewMode } from "./model";

const KEY = "folio-state-v1";
const DATABASE = "folio-files";
const STORE = "blobs";

export type SavedState = {
  entries: Entry[];
  view: ViewMode;
  dark: boolean;
  demo: boolean;
  history: string[];
};
export function loadState(): (Partial<SavedState> & Pick<SavedState, "entries">) | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SavedState;
    return Array.isArray(data.entries) ? data : null;
  } catch {
    return null;
  }
}
export function saveState(state: SavedState): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
// The contents store is opened once and kept: importing a folder writes hundreds of files, and opening it again
// for each one was most of the wait.
let opened: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  opened ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DATABASE, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => {
      const database = req.result;
      // A store the browser closes, or another tab needs to upgrade, is opened again on the next use.
      database.onclose = () => {
        opened = null;
      };
      database.onversionchange = () => {
        database.close();
        opened = null;
      };
      resolve(database);
    };
    req.onerror = () => reject(req.error);
  }).catch((error: unknown) => {
    opened = null;
    throw error;
  });
  return opened;
}
/** Runs one request on the contents store and answers once its transaction has finished. */
async function inStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await open();
  return new Promise<T>((resolve, reject) => {
    const tx = database.transaction(STORE, mode);
    const req = run(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
export async function putBlob(id: string, blob: Blob): Promise<void> {
  await inStore("readwrite", (store) => store.put(blob, id));
}
export function getBlob(id: string): Promise<Blob | undefined> {
  return inStore<Blob | undefined>("readonly", (store) => store.get(id));
}
export async function deleteBlob(id: string): Promise<void> {
  await inStore("readwrite", (store) => store.delete(id));
}
/** The content of a file: drawn on the spot for a demo file, read from this browser for an imported one. */
export async function blobFor(e: Entry): Promise<Blob> {
  if (e.demo)
    return new Blob(
      [e.kind === "image" ? demoImage(e) : (e.content ?? "Arquivo de demonstração")],
      { type: e.mime || "text/plain" },
    );
  const blob = await getBlob(e.id);
  if (!blob)
    throw new Error("O conteúdo não está disponível neste navegador. Importe o arquivo novamente.");
  return blob;
}
export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
