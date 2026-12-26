// The address a file's small picture is drawn from: a small picture the phone makes once and keeps, so a folder full
// of photos and videos does not open every one of them to draw its list. Where the phone cannot make one, a photo is
// drawn from the photo itself.
import { useEffect, useState } from "react";

import { photoThumbAvailable, photoThumbOf, thumbAvailable, videoThumbOf } from "@/modules/storage-volumes";

import { pathOf } from "./device-files";

// The pictures already made, by the file's address; null for a video that gives none.
const known = new Map<string, string | null>();
const KNOWN_PICTURES = 3000;

/** Undefined while the picture is being made, null when there is none to show. */
export function usePicture(source?: { uri: string; video: boolean }): string | null | undefined {
  const uri = source?.uri;
  const video = source?.video ?? false;
  const made = Boolean(uri && (video ? thumbAvailable : photoThumbAvailable) && uri.startsWith("file://"));
  const [, redraw] = useState(0);

  useEffect(() => {
    if (!uri || !made || known.has(uri)) return;
    let live = true;
    void (video ? videoThumbOf(pathOf(uri)) : photoThumbOf(pathOf(uri))).then((picture) => {
      // A picture let go because the list moved on is asked for again when its row comes back; a photo that gives
      // no small picture is drawn from itself.
      const shown = picture ?? (video ? null : uri);
      if (shown) {
        if (known.size >= KNOWN_PICTURES) known.clear();
        known.set(uri, shown);
      }
      if (live) redraw((value) => value + 1);
    });
    return () => {
      live = false;
    };
  }, [uri, made, video]);

  if (!uri) return null;
  return made ? known.get(uri) : uri;
}
