// The icon each kind of file and each standard folder of the phone is drawn with.
import type { Kind } from "./files";
import { symbolProps } from "./symbols";

type Symbol = ReturnType<typeof symbolProps>;

export const folderSymbol: Symbol = symbolProps("folder.fill");

export const kindSymbols: Record<Kind, Symbol> = {
  folder: folderSymbol,
  image: symbolProps("photo", { android: "image" }),
  audio: symbolProps("music.note"),
  video: symbolProps("film", { android: "movie" }),
  pdf: symbolProps("doc.text"),
  archive: symbolProps("archivebox", { android: "folder_zip" }),
  doc: symbolProps("doc.text"),
};

const placeSymbols: Record<string, Symbol> = {
  root: symbolProps("iphone"),
  download: symbolProps("square.and.arrow.down"),
  "images-camera": symbolProps("camera"),
  "videos-camera": symbolProps("camera"),
  "images-download": symbolProps("square.and.arrow.down"),
  "images-instagram": symbolProps("heart"),
  "images-screenshots": symbolProps("iphone"),
  pictures: symbolProps("photo", { android: "image" }),
  movies: symbolProps("film", { android: "movie" }),
  music: symbolProps("music.note"),
  documents: symbolProps("doc.text"),
  whatsapp: symbolProps("message"),
  "whatsapp-business": symbolProps("message"),
};

// The hue each shortcut borrows, so the home screen and the folders speak the same colors.
const placeKinds: Record<string, Kind> = {
  download: "archive",
  "images-camera": "image",
  "images-download": "image",
  "images-instagram": "image",
  "images-screenshots": "image",
  "videos-camera": "video",
  pictures: "image",
  movies: "video",
  music: "audio",
  documents: "doc",
  whatsapp: "image",
  "whatsapp-business": "image",
};

export const placeKind = (key: string): Kind => placeKinds[key] ?? "folder";

/** The icon of a shortcut of the phone's memory, by its key. */
export const placeSymbol = (key: string): Symbol => placeSymbols[key] ?? folderSymbol;
