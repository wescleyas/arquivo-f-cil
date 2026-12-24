// The example the app shows where there is no phone storage, such as Quick view: a phone memory and a pendrive kept
// as one changeable tree, so browsing, creating, copying, moving and deleting can all be tried.
import { isAtOrUnder, sortEntries, type Entry, type Pending, type SavedFolder, type Snapshot } from "./files";

const day = 86_400_000;

export const exampleSnapshot: Snapshot = {
  usbStorageDevices: 1,
  access: "granted",
  volumes: [
    { id: "primary", name: "Armazenamento interno", removable: false, primary: true, mounted: true, readOnly: false, initialUri: null, path: "primary" },
    { id: "3A1F-08C2", name: "SanDisk 32 GB", removable: true, primary: false, mounted: true, readOnly: false, initialUri: null, path: "3A1F-08C2" },
  ],
};

export const exampleFolders: SavedFolder[] = [
  { uri: "exemplo://3A1F-08C2/Fotos da viagem", name: "Fotos da viagem", removable: true },
];

const exampleExtra: SavedFolder[] = [
  { uri: "exemplo://3A1F-08C2/Música", name: "Música", removable: true },
  { uri: "exemplo://primary/WhatsApp", name: "WhatsApp", removable: false },
];

const exampleFiles: Record<string, [string, number, number][]> = {
  "exemplo://3A1F-08C2/Fotos da viagem": [
    ["Praia do Forte 1.jpg", 3_412_000, 3], ["Praia do Forte 2.jpg", 2_987_000, 3], ["Pelourinho.jpg", 4_120_000, 4],
    ["Farol da Barra.mp4", 48_300_000, 4], ["Roteiro.pdf", 412_000, 9],
  ],
  "exemplo://primary/Download": [
    ["Boleto dezembro.pdf", 96_000, 1], ["Comprovante Pix.pdf", 54_000, 2], ["Receita de bolo.txt", 2_100, 6],
    ["Planilha de gastos.xlsx", 31_000, 12], ["Áudio da reunião.m4a", 7_800_000, 15],
  ],
  "exemplo://primary/Documents": [
    ["Contrato de aluguel.pdf", 780_000, 30], ["RG frente.jpg", 1_200_000, 44], ["Currículo.docx", 64_000, 58],
  ],
  "exemplo://3A1F-08C2/Música": [["Forró pé de serra.mp3", 6_100_000, 20], ["Samba de roda.mp3", 5_400_000, 20]],
  "exemplo://primary/WhatsApp": [["Imagem recebida.jpg", 880_000, 0], ["Documento recebido.pdf", 220_000, 2]],
  "exemplo://3A1F-08C2/Fotos da viagem/Praia": [["Pôr do sol.jpg", 2_640_000, 3], ["Coqueiros.jpg", 3_050_000, 3]],
  "exemplo://primary/DCIM/Camera": [
    ["IMG_20261223_184502.jpg", 3_870_000, 0], ["IMG_20261222_101233.jpg", 4_210_000, 1], ["IMG_20261220_163040.jpg", 3_340_000, 3],
    ["VID_20261220_163512.mp4", 86_400_000, 3], ["IMG_20261214_092755.jpg", 2_960_000, 9],
  ],
  "exemplo://primary/Pictures/Screenshots": [["Screenshot_20261221-213344.png", 640_000, 2], ["Screenshot_20261216-081902.png", 710_000, 7]],
  "exemplo://primary/Music": [["Asa Branca.mp3", 5_900_000, 40], ["Aquarela.mp3", 6_700_000, 40]],
  "exemplo://primary/Movies": [["Aniversário da Lúcia.mp4", 212_000_000, 18]],
};

const exampleSubfolders: Record<string, string[]> = {
  "exemplo://3A1F-08C2/Fotos da viagem": ["Praia"],
  "exemplo://3A1F-08C2": ["Fotos da viagem", "Música"],
  "exemplo://primary": ["Android", "DCIM", "Documents", "Download", "Movies", "Music", "Pictures", "WhatsApp"],
  "exemplo://primary/DCIM": ["Camera"],
  "exemplo://primary/Pictures": ["Screenshots"],
  "exemplo://primary/Android": [],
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
export function exampleAttach(pending: Pending, destUri: string) {
  const node = (exampleTree.get(pending.parentUri) ?? []).find((item) => item.name === pending.name);
  if (!node) throw new Error("missing");
  const copies = [...exampleTree.entries()]
    .filter(([key]) => isAtOrUnder(key, pending.uri))
    .map(([key, value]): [string, ExampleNode[]] => [`${destUri}/${pending.name}${key.slice(pending.uri.length)}`, value.map((item) => ({ ...item }))]);
  for (const [key, value] of copies) exampleTree.set(key, value);
  exampleTree.set(destUri, [...(exampleTree.get(destUri) ?? []), { ...node }]);
}


export const exampleHas = (uri: string) => exampleTree.has(uri);

/** The next example folder the "picker" hands out; null once every one is on the list. */
export function examplePick(startUri: string | null, saved: SavedFolder[]): SavedFolder | null {
  const pool = [...exampleFolders, ...exampleExtra];
  const wanted = startUri ? pool.filter((item) => item.removable) : pool;
  return wanted.find((item) => !saved.some((folder) => folder.uri === item.uri)) ?? null;
}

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
      };
    }),
  );
}
