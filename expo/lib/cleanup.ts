// The cleaning tools: what each one looks for in the phone's memory. They only find and suggest; what the person
// chooses goes to the trash like any other deletion. In Quick view they answer from the example.
import {
  findDuplicatesAt,
  findLargeAt,
  findLeftoversAt,
  stopScans,
  toolsAvailable,
  type ScanProgress,
} from "@/modules/storage-volumes";

import { isExample, pathOf, phoneRoot, uriOf } from "./device-files";
import { exampleFind, exampleHas, exampleList } from "./example-files";
import {
  bestCopy,
  copiesLabel,
  extensionOf,
  extensionsShown,
  leftoverRules,
  leftoversIn,
  parentOf,
  sizeSteps,
  spareCopies,
  TRASH_FOLDER,
  type CopyGroup,
  type Finding,
  type Leftover,
} from "./files";

export type Tool = "duplicates" | "large" | "leftovers";

/** The tools, in the order the screen offers them, in the person's words. */
export const tools = [
  { key: "duplicates", title: "Arquivos duplicados", line: "Cópias iguais e fotos muito parecidas", symbol: "doc.on.doc" },
  { key: "large", title: "Arquivos grandes e antigos", line: "Por tamanho e tempo sem alteração", symbol: "hourglass" },
  { key: "leftovers", title: "Pastas vazias e temporários", line: "Sobras que não servem para nada", symbol: "sparkles" },
] as const;

export const toolOf = (key: string | undefined) => tools.find((tool) => tool.key === key) ?? tools[0];

/** One block of what a tool found; `best` is the address of the copy worth keeping, where there is one. */
export type Section = { key: string; title: string | null; best?: string; items: Finding[] };

/** What a tool found and which of it the screen starts with chosen. */
export type Scan = { sections: Section[]; suggested: string[] };

/** Whether the tools can run here; an install made before them cannot. */
export const cleanupReady = isExample || toolsAvailable;

export { stopScans };
export type { ScanProgress };

const nameOf = (path: string) => path.slice(path.lastIndexOf("/") + 1);

// The most a tool brings at once: enough to free a lot, never so much that the list crawls.
const LARGE_LIMIT = 1000;

function exampleFiles(root: string): Finding[] {
  return exampleFind({ roots: [root], extensions: [], query: "", hidden: false, order: "size", limit: Number.MAX_SAFE_INTEGER, skip: TRASH_FOLDER }).map((entry) => {
    const details = entry.details?.();
    return { uri: entry.uri, name: entry.name, isFolder: false, size: details?.size ?? 0, modified: details?.modified ?? null, preview: entry.preview };
  });
}

// The example has no file contents: files of the same size and kind stand for copies, and photos of one folder
// whose names differ only in a number at the end stand for photos that look alike.
function exampleCopies(root: string): CopyGroup[] {
  const files = exampleFiles(root);
  const gather = (list: Finding[], key: (file: Finding) => string) => {
    const groups = new Map<string, Finding[]>();
    for (const file of list) groups.set(key(file), [...(groups.get(key(file)) ?? []), file]);
    return [...groups.values()].filter((group) => group.length > 1);
  };
  const exact = gather(files, (file) => `${file.size}|${extensionOf(file.name)}`);
  const copies = new Set(exact.flat().map((file) => file.uri));
  const images = extensionsShown("image");
  const photos = files.filter((file) => !copies.has(file.uri) && images.includes(extensionOf(file.name)));
  const alike = gather(photos, (file) => `${parentOf(file.uri)}|${file.name.replace(/\.[^.]+$/, "").replace(/[\s\d]+$/, "")}`);
  return [...exact.map((items) => ({ similar: false, items })), ...alike.map((items) => ({ similar: true, items }))];
}

function copySections(groups: CopyGroup[]): Scan {
  // The groups that free the most come first.
  const freed = (group: CopyGroup) => spareCopies(group).reduce((total, item) => total + item.size, 0);
  const sorted = [...groups].sort((a, b) => Number(a.similar) - Number(b.similar) || freed(b) - freed(a));
  return {
    sections: sorted.map((group, index) => ({
      key: `copies-${index}`,
      title: copiesLabel(group),
      best: group.items[bestCopy(group)]?.uri,
      items: group.items,
    })),
    // Exact copies differ in nothing, so the spare ones start chosen; photos that look alike wait for the person.
    suggested: sorted.filter((group) => !group.similar).flatMap((group) => spareCopies(group).map((item) => item.uri)),
  };
}

function leftoverSections(found: Leftover[]): Scan {
  const empty = found.filter((item) => item.kind === "empty");
  const temp = found.filter((item) => item.kind === "temp").sort((a, b) => b.size - a.size);
  const sections: Section[] = [];
  if (empty.length > 0) sections.push({ key: "empty", title: empty.length === 1 ? "1 pasta vazia" : `${empty.length} pastas vazias`, items: empty });
  if (temp.length > 0) sections.push({ key: "temp", title: temp.length === 1 ? "1 item temporário" : `${temp.length} itens temporários`, items: temp });
  return { sections, suggested: found.map((item) => item.uri) };
}

/** What is left of a tool's findings once some of them are gone; copies left alone are copies no more. */
export function dropFound(scan: Scan, uris: string[]): Scan {
  const gone = new Set(uris);
  return {
    sections: scan.sections
      .map((section) => ({ ...section, items: section.items.filter((item) => !gone.has(item.uri)) }))
      .filter((section) => section.items.length > (section.best ? 1 : 0)),
    suggested: scan.suggested.filter((uri) => !gone.has(uri)),
  };
}

/** Runs a tool over the phone's memory. Rejects when it cannot run, or when it was told to stop. */
export async function scan(tool: Tool, onProgress?: (progress: ScanProgress) => void): Promise<Scan> {
  const root = phoneRoot();
  if (!root || !cleanupReady) throw new Error("unavailable");
  if (isExample) {
    // The example answers at once; a short wait shows the search as the phone shows it.
    await new Promise<void>((resolve) => setTimeout(resolve, 300));
    if (tool === "duplicates") return copySections(exampleCopies(root));
    if (tool === "large") return { sections: [{ key: "large", title: null, items: exampleFiles(root).filter((file) => file.size >= sizeSteps[0].bytes) }], suggested: [] };
    return leftoverSections(
      leftoversIn(root, (uri) =>
        exampleHas(uri) ? exampleList(uri).map((entry) => ({ uri: entry.uri, name: entry.name, isFolder: entry.isFolder, size: entry.details?.().size ?? 0 })) : null,
      ),
    );
  }
  const base = pathOf(root);
  if (tool === "duplicates") {
    const groups = await findDuplicatesAt(base, TRASH_FOLDER, extensionsShown("image"), onProgress);
    return copySections(
      groups.map((group) => ({
        similar: group.similar,
        items: group.paths.map((path, index) => ({
          uri: uriOf(path),
          name: nameOf(path),
          isFolder: false,
          size: group.sizes[index] ?? 0,
          modified: group.modified[index] || null,
          pixels: group.pixels[index] || undefined,
        })),
      })),
    );
  }
  if (tool === "large") {
    const found = await findLargeAt(base, sizeSteps[0].bytes, LARGE_LIMIT, TRASH_FOLDER);
    return {
      sections: [
        {
          key: "large",
          title: null,
          items: found.paths.map((path, index) => ({ uri: uriOf(path), name: nameOf(path), isFolder: false, size: found.sizes[index] ?? 0, modified: found.modified[index] || null })),
        },
      ],
      suggested: [],
    };
  }
  const found = await findLeftoversAt(base, leftoverRules);
  return leftoverSections(
    found.paths.map((path, index) => ({
      uri: uriOf(path),
      name: nameOf(path),
      isFolder: found.folders[index] ?? false,
      size: found.sizes[index] ?? 0,
      modified: null,
      kind: found.kinds[index] === "empty" ? "empty" : "temp",
    })),
  );
}
