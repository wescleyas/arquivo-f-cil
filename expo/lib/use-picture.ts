// The address a file's small picture is drawn from. A photo is drawn from the photo itself; a video from a small
// picture the phone makes once and keeps, so a folder full of videos does not open every video to draw its list.
import { useEffect, useState } from "react";

import { thumbAvailable, videoThumbOf } from "@/modules/storage-volumes";

import { pathOf } from "./device-files";

// The pictures already made, by the video's address; null for a video that gives none.
const known = new Map<string, string | null>();
const KNOWN_PICTURES = 3000;

/** Undefined while the picture is being made, null when there is none to show. */
export function usePicture(source?: { uri: string; video: boolean }): string | null | undefined {
  const uri = source?.uri;
  const made = Boolean(uri && source?.video && thumbAvailable && uri.startsWith("file://"));
  const [, redraw] = useState(0);

  useEffect(() => {
    if (!uri || !made || known.has(uri)) return;
    let live = true;
    void videoThumbOf(pathOf(uri)).then((picture) => {
      // A picture let go because the list moved on is asked for again when its row comes back.
      if (picture) {
        if (known.size >= KNOWN_PICTURES) known.clear();
        known.set(uri, picture);
      }
      if (live) redraw((value) => value + 1);
    });
    return () => {
      live = false;
    };
  }, [uri, made]);

  if (!uri) return null;
  return made ? known.get(uri) : uri;
}
