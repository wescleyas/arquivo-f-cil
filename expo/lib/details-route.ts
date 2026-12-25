// The way to the sheet that tells everything about an item, the same from a folder and from the viewer.
import type { Entry } from "./files";

/** The address of the sheet that tells everything about an item. */
export function detailsRoute(entry: Entry, parentUri: string) {
  let details: { size: number; modified: number | null } | undefined;
  try {
    details = entry.details?.();
  } catch {
    details = undefined;
  }
  return {
    pathname: "/details" as const,
    params: {
      uri: entry.uri,
      parentUri,
      name: entry.name,
      folder: entry.isFolder ? "1" : "",
      size: details ? String(details.size) : "",
      modified: details?.modified ? String(details.modified) : "",
    },
  };
}
