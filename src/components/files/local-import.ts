// Bringing files from the device into the file manager. The originals are only read, never changed.
import { createEntry, kindOf, type Entry } from "./model";
import { putBlob } from "./storage";

type DirectoryHandle = {
  kind: "directory";
  name: string;
  values: () => AsyncIterable<DirectoryHandle | LocalFileHandle>;
};
type LocalFileHandle = { kind: "file"; getFile: () => Promise<File> };
type DirectoryPicker = () => Promise<DirectoryHandle>;

/** The browser's folder picker; undefined where the browser can only pick files. */
export function directoryPicker(): DirectoryPicker | undefined {
  const api = window as unknown as { showDirectoryPicker?: DirectoryPicker };
  return api.showDirectoryPicker?.bind(window);
}
async function storeFile(file: File, parent: string, modified: number): Promise<Entry> {
  const id = crypto.randomUUID();
  await putBlob(id, file);
  return createEntry({
    id,
    name: file.name,
    kind: kindOf(file.name, file.type),
    parent,
    size: file.size,
    modified,
    mime: file.type,
  });
}
/** Stores the chosen files and answers the items to add to a folder. */
export async function importFileList(files: FileList | File[], parent: string): Promise<Entry[]> {
  const created: Entry[] = [];
  for (const file of Array.from(files))
    created.push(await storeFile(file, parent, file.lastModified || Date.now()));
  return created;
}
/** Stores a whole folder of the device, with its subfolders, and answers the items to add. */
export async function importDirectory(root: DirectoryHandle, parent: string): Promise<Entry[]> {
  const created: Entry[] = [];
  async function walk(dir: DirectoryHandle, into: string) {
    const id = crypto.randomUUID();
    created.push(
      createEntry({ id, name: dir.name, kind: "folder", parent: into, modified: Date.now() }),
    );
    for await (const child of dir.values()) {
      if (child.kind === "directory") await walk(child, id);
      else {
        const file = await child.getFile();
        created.push(await storeFile(file, id, file.lastModified));
      }
    }
  }
  await walk(root, parent);
  return created;
}
