// The space photos, videos, audio and documents take on the phone, measured after the home screen is drawn and
// kept between visits, so the screen opens with the last figures while the memory is measured again.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

import { spaceByKind } from "./device-files";
import type { SpaceByKind } from "./files";
import { useFoldersVersion } from "./pending";

const STORE_KEY = "arquivo-facil/espaco-por-tipo";
let known: SpaceByKind | null = null;

const isSpace = (value: unknown): value is SpaceByKind => {
  const space = value as Partial<SpaceByKind> | null;
  return Array.isArray(space?.sizes) && Array.isArray(space.counts) && [...space.sizes, ...space.counts].every((item) => typeof item === "number");
};

/** Undefined while the memory was never measured; `measure` false keeps the last figures without reading again. */
export function useSpaceByKind(rootUri: string | null, measure: boolean): SpaceByKind | undefined {
  const version = useFoldersVersion();
  const [space, setSpace] = useState<SpaceByKind | undefined>(known ?? undefined);

  useEffect(() => {
    if (!rootUri || !measure) return;
    let live = true;
    const restored = known
      ? Promise.resolve()
      : AsyncStorage.getItem(STORE_KEY)
          .then((saved) => {
            const stored: unknown = saved ? JSON.parse(saved) : null;
            if (!isSpace(stored) || known) return;
            known = stored;
            if (live) setSpace(stored);
          })
          .catch(() => {
            // The memory is simply measured.
          });
    void restored
      .then(() => spaceByKind(rootUri))
      .then((measured) => {
        if (!measured) return;
        known = measured;
        if (live) setSpace(measured);
        AsyncStorage.setItem(STORE_KEY, JSON.stringify(measured)).catch(() => {
          // The figures still hold until the app closes.
        });
      });
    return () => {
      live = false;
    };
  }, [rootUri, measure, version]);

  return space;
}
