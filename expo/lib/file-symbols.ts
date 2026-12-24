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
  camera: symbolProps("camera"),
  pictures: symbolProps("photo", { android: "image" }),
  movies: symbolProps("film", { android: "movie" }),
  music: symbolProps("music.note"),
  documents: symbolProps("doc.text"),
};

/** The icon of a shortcut of the phone's memory, by its key. */
export const placeSymbol = (key: string): Symbol => placeSymbols[key] ?? folderSymbol;
