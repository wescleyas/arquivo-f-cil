// The folders the person allowed one by one, kept between visits.
import { useCallback, useEffect, useState } from "react";

import { isExample, loadSavedFolders, storeSavedFolders } from "./device-files";
import type { SavedFolder } from "./files";

export function useSavedFolders() {
  const [folders, setFolders] = useState<SavedFolder[]>([]);
  const [example, setExample] = useState(isExample);

  useEffect(() => {
    let alive = true;
    void loadSavedFolders().then((saved) => {
      if (alive) setFolders(saved);
    });
    return () => {
      alive = false;
    };
  }, []);

  const save = useCallback((next: SavedFolder[]) => {
    setFolders(next);
    void storeSavedFolders(next);
  }, []);

  const clearExample = useCallback(() => {
    setExample(false);
    setFolders([]);
  }, []);

  return { folders, save, example, clearExample };
}
