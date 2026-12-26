// The example the app shows where there is no phone storage, such as Quick view: a phone memory kept as one
// changeable tree, so browsing, creating, renaming, copying, moving and deleting can all be tried.
import type { Find } from "@/modules/storage-volumes";

import {
  extensionOf,
  hasPreview,
  isAtOrUnder,
  isHiddenName,
  matchesName,
  sortEntries,
  type Entry,
  type Extraction,
  type PendingItem,
  type Snapshot,
  type SpaceByKind,
} from "./files";

const day = 86_400_000;

export const exampleSnapshot: Snapshot = {
  access: "granted",
  volumes: [{ id: "primary", name: "Armazenamento interno", primary: true, path: "primary" }],
};

const exampleFiles: Record<string, [string, number, number][]> = {
  "exemplo://primary/Viagem": [
    ["Praia do Forte 1.jpg", 3_412_000, 3], ["Praia do Forte 2.jpg", 2_987_000, 3], ["Pelourinho.jpg", 4_120_000, 4],
    ["Farol da Barra.mp4", 48_300_000, 4], ["Roteiro.pdf", 412_000, 9], ["Fotos.zip", 18_700_000, 9],
  ],
  "exemplo://primary/Viagem/Praia": [["Pôr do sol.jpg", 2_640_000, 3], ["Coqueiros.jpg", 3_050_000, 3]],
  "exemplo://primary/Download": [
    ["Boleto dezembro.pdf", 96_000, 1], ["Comprovante Pix.pdf", 54_000, 2], ["Receita de bolo.txt", 2_100, 6],
    ["Planilha de gastos.xlsx", 31_000, 12], ["Áudio da reunião.m4a", 7_800_000, 15], ["Mapa do bairro.png", 1_750_000, 4],
    ["Cardápio.jpg", 620_000, 8], ["Boleto dezembro (1).pdf", 96_000, 1], ["Jogo.apk.crdownload", 23_400_000, 21],
  ],
  "exemplo://primary/Viagem/temp": [["rascunho.tmp", 120_000, 30]],
  "exemplo://primary/Documents": [
    ["Contrato de aluguel.pdf", 780_000, 30], ["RG frente.jpg", 1_200_000, 44], ["Currículo.docx", 64_000, 58],
  ],
  "exemplo://primary/Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Images": [
    ["IMG-20261224-WA0003.jpg", 880_000, 1], ["IMG-20261223-WA0011.jpg", 1_140_000, 2], ["IMG-20261220-WA0007.jpg", 760_000, 5],
  ],
  "exemplo://primary/Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Video": [["VID-20261222-WA0002.mp4", 14_600_000, 3]],
  "exemplo://primary/Android/media/com.whatsapp/WhatsApp/Media/WhatsApp Documents": [["Orçamento.pdf", 220_000, 2]],
  "exemplo://primary/DCIM/Camera": [
    ["IMG_20261223_184502.jpg", 3_870_000, 0], ["IMG_20261222_101233.jpg", 4_210_000, 1], ["IMG_20261220_163040.jpg", 3_340_000, 3],
    ["VID_20261220_163512.mp4", 86_400_000, 3], ["IMG_20261214_092755.jpg", 2_960_000, 9],
  ],
  "exemplo://primary/Pictures/Screenshots": [["Screenshot_20261221-213344.png", 640_000, 2], ["Screenshot_20261216-081902.png", 710_000, 7]],
  "exemplo://primary/Pictures/Instagram": [["IMG_20261218_203011_442.jpg", 1_480_000, 6], ["IMG_20261209_114530_118.jpg", 1_310_000, 15]],
  "exemplo://primary/Pictures": [["Convite da festa.png", 930_000, 11], [".nomedia", 0, 200]],
  "exemplo://primary/Music": [["Asa Branca.mp3", 5_900_000, 40], ["Aquarela.mp3", 6_700_000, 40]],
  "exemplo://primary/Movies": [["Aniversário da Lúcia.mp4", 212_000_000, 18]],
};

const exampleSubfolders: Record<string, string[]> = {
  "exemplo://primary": ["Android", "DCIM", "Documents", "Download", "Movies", "Music", "Pictures", "Viagem"],
  "exemplo://primary/Viagem": ["Praia", "temp"],
  "exemplo://primary/Documents": ["Notas antigas"],
  "exemplo://primary/Documents/Notas antigas": ["Rascunhos"],
  "exemplo://primary/Documents/Notas antigas/Rascunhos": [],
  "exemplo://primary/DCIM": ["Camera"],
  "exemplo://primary/Pictures": ["Instagram", "Screenshots", "WhatsApp"],
  "exemplo://primary/Pictures/WhatsApp": [],
  "exemplo://primary/Android": ["media"],
  "exemplo://primary/Android/media": ["com.whatsapp"],
  "exemplo://primary/Android/media/com.whatsapp": ["WhatsApp"],
  "exemplo://primary/Android/media/com.whatsapp/WhatsApp": ["Media"],
  "exemplo://primary/Android/media/com.whatsapp/WhatsApp/Media": ["WhatsApp Documents", "WhatsApp Images", "WhatsApp Video"],
};

type ExampleNode = { name: string; isFolder: boolean; size: number; daysAgo: number };

// The example folders as one changeable tree, so creating, copying, moving and deleting can be tried without a phone.
const exampleTree = new Map<string, ExampleNode[]>();
for (const [uri, files] of Object.entries(exampleFiles)) {
  exampleTree.set(uri, files.map(([name, size, daysAgo]) => ({ name, isFolder: false, size, daysAgo })));
}
for (const [uri, names] of Object.entries(exampleSubfolders)) {
  exampleTree.set(uri, [...names.map((name) => ({ name, isFolder: true, size: 0, daysAgo: 0 })), ...(exampleTree.get(uri) ?? [])]);
}

/** Takes an item out of the example; the answer puts it back. */
export function exampleDetach(uri: string, parentUri: string): () => void {
  const siblings = exampleTree.get(parentUri) ?? [];
  const name = uri.slice(parentUri.length + 1);
  const node = siblings.find((item) => item.name === name);
  const kept = [...exampleTree.entries()].filter(([key]) => isAtOrUnder(key, uri));
  exampleTree.set(parentUri, siblings.filter((item) => item !== node));
  for (const [key] of kept) exampleTree.delete(key);
  return () => {
    if (node) exampleTree.set(parentUri, [...(exampleTree.get(parentUri) ?? []), node]);
    for (const [key, value] of kept) exampleTree.set(key, value);
  };
}

/** Copies an item of the example, with everything in it, into another folder. */
export function exampleAttach(item: PendingItem, parentUri: string, destUri: string) {
  const node = (exampleTree.get(parentUri) ?? []).find((entry) => entry.name === item.name);
  if (!node) throw new Error("missing");
  const copies = [...exampleTree.entries()]
    .filter(([key]) => isAtOrUnder(key, item.uri))
    .map(([key, value]): [string, ExampleNode[]] => [`${destUri}/${item.name}${key.slice(item.uri.length)}`, value.map((entry) => ({ ...entry }))]);
  for (const [key, value] of copies) exampleTree.set(key, value);
  exampleTree.set(destUri, [...(exampleTree.get(destUri) ?? []), { ...node }]);
}

/** Gives an item of the example another name, taking everything in it along. */
export function exampleRename(uri: string, parentUri: string, name: string) {
  const old = uri.slice(parentUri.length + 1);
  exampleTree.set(parentUri, (exampleTree.get(parentUri) ?? []).map((node) => (node.name === old ? { ...node, name } : node)));
  for (const [key, value] of [...exampleTree.entries()].filter(([key]) => isAtOrUnder(key, uri))) {
    exampleTree.delete(key);
    exampleTree.set(`${parentUri}/${name}${key.slice(uri.length)}`, value);
  }
}

export const exampleHas = (uri: string) => exampleTree.has(uri);

export function exampleCreateFolder(parentUri: string, name: string): void {
  exampleTree.set(parentUri, [...(exampleTree.get(parentUri) ?? []), { name, isFolder: true, size: 0, daysAgo: 0 }]);
  exampleTree.set(`${parentUri}/${name}`, []);
}

export function exampleList(uri: string): Entry[] {
  return sortEntries(
    (exampleTree.get(uri) ?? []).map((node): Entry => {
      if (node.isFolder) return { uri: `${uri}/${node.name}`, name: node.name, isFolder: true };
      return {
        uri: `${uri}/${node.name}`,
        name: node.name,
        isFolder: false,
        details: () => ({ size: node.size, modified: Date.now() - node.daysAgo * day }),
        preview: hasPreview(node.name) ? examplePicture(node.name) : undefined,
        stamp: `${node.size}:${node.daysAgo}`,
      };
    }),
  );
}

/** What is found under some folders of the example, as the phone finds it. */
export function exampleFind(find: Find): Entry[] {
  const found: Entry[] = [];
  const walk = (uri: string) => {
    for (const entry of exampleList(uri)) {
      if (entry.name === find.skip || (!find.hidden && isHiddenName(entry.name))) continue;
      if (entry.isFolder) walk(entry.uri);
      if (entry.isFolder && (!find.query || find.extensions.length > 0)) continue;
      if (find.extensions.length > 0 && !find.extensions.includes(extensionOf(entry.name))) continue;
      if (find.query && !matchesName(entry.name, find.query)) continue;
      found.push(entry);
    }
  };
  for (const root of new Set(find.roots)) if (exampleTree.has(root)) walk(root);
  return sortEntries(found, find.order).slice(0, find.limit);
}

/** The space and the number of files of each group of endings in the example. */
export function exampleSpace(rootUri: string, groups: string[][]): SpaceByKind {
  // The example phone is far fuller than its few files: each stands for many like it.
  const SCALE = 46;
  const sizes = groups.map(() => 0);
  const counts = groups.map(() => 0);
  const walk = (uri: string) => {
    for (const node of exampleTree.get(uri) ?? []) {
      if (isHiddenName(node.name)) continue;
      if (node.isFolder) {
        walk(`${uri}/${node.name}`);
        continue;
      }
      const group = groups.findIndex((extensions) => extensions.includes(extensionOf(node.name)));
      if (group < 0) continue;
      sizes[group] = (sizes[group] ?? 0) + node.size * SCALE;
      counts[group] = (counts[group] ?? 0) + 1;
    }
  };
  walk(rootUri);
  return { sizes, counts };
}

/** A small drawn landscape standing for a photo of the example, different for each name. */
function examplePicture(name: string): string {
  let seed = 0;
  for (const letter of name) seed = (seed * 31 + letter.charCodeAt(0)) % 360;
  const sun = 30 + (seed % 60);
  const picture =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 90" preserveAspectRatio="xMidYMid slice">` +
    `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${seed},55%,62%)"/>` +
    `<stop offset="1" stop-color="hsl(${(seed + 40) % 360},70%,84%)"/></linearGradient></defs>` +
    `<rect width="120" height="90" fill="url(#s)"/><circle cx="${sun}" cy="30" r="11" fill="hsl(45,95%,88%)"/>` +
    `<path d="M0 68 L34 44 L62 62 L88 40 L120 64 V90 H0Z" fill="hsl(${(seed + 150) % 360},32%,36%)"/>` +
    `<path d="M0 78 L44 60 L80 74 L120 58 V90 H0Z" fill="hsl(${(seed + 150) % 360},36%,26%)"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(picture)}`;
}

// What the zips of the example hold, leftovers of other computers included, so the extraction can be tried.
const exampleZips: Record<string, string[]> = {
  "Fotos.zip": [
    "Fotos/", "Fotos/Chegada.jpg", "Fotos/Feira de São Joaquim.jpg", "Fotos/Vídeos/", "Fotos/Vídeos/Barco.mp4",
    "Fotos/Lista de lugares.txt", "__MACOSX/Fotos/._Chegada.jpg", "Fotos/.DS_Store",
  ],
};

/** The names inside a zip of the example. */
export const exampleZipEntries = (name: string) => exampleZips[name] ?? ["Leia-me.txt", "Imagens/Capa.jpg"];

/** Puts the planned contents of a zip into the example, as a new folder. */
export function exampleExtract(parentUri: string, plan: Extraction) {
  const rootUri = `${parentUri}/${plan.folder}`;
  exampleCreateFolder(parentUri, plan.folder);
  for (const entry of plan.entries) {
    const parts = entry.replace(/\\/g, "/").slice(plan.strip).split("/").filter(Boolean);
    const isFolder = entry.endsWith("/");
    let uri = rootUri;
    parts.forEach((name, index) => {
      const last = index === parts.length - 1;
      const siblings = exampleTree.get(uri) ?? [];
      if (!siblings.some((node) => node.name === name)) {
        if (last && !isFolder) exampleTree.set(uri, [...siblings, { name, isFolder: false, size: 900_000 + name.length * 137_000, daysAgo: 9 }]);
        else exampleCreateFolder(uri, name);
      }
      uri = `${uri}/${name}`;
    });
  }
}
