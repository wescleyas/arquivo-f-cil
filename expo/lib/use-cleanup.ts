// One cleaning tool at work: its search, how far it is, what it found and what the person has chosen to remove.
import { useCallback, useEffect, useState } from "react";

import { cleanupReady, dropFound, scan, stopScans, type Scan, type ScanProgress, type Tool } from "./cleanup";

export type CleanupState = { status: "scanning" } | { status: "ready"; scan: Scan } | { status: "error" } | { status: "unavailable" };

export function useCleanup(tool: Tool) {
  const [state, setState] = useState<CleanupState>(cleanupReady ? { status: "scanning" } : { status: "unavailable" });
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(() => new Set());
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!cleanupReady) return;
    let live = true;
    setState({ status: "scanning" });
    setProgress(null);
    scan(tool, (step) => {
      if (live) setProgress(step);
    })
      .then((found) => {
        if (!live) return;
        // The search suggests; the person decides.
        setChosen(new Set(found.suggested));
        setState({ status: "ready", scan: found });
      })
      .catch(() => {
        if (live) setState({ status: "error" });
      });
    return () => {
      live = false;
      // Nobody waits for a search of a screen that was left.
      stopScans();
    };
  }, [tool, attempt]);

  /** Chooses the given items and lets go of the others named. */
  const choose = useCallback((add: string[], remove: string[] = []) => {
    setChosen((current) => {
      const next = new Set(current);
      for (const uri of remove) next.delete(uri);
      for (const uri of add) next.add(uri);
      return next;
    });
  }, []);

  /** Takes what was removed out of the findings. */
  const drop = useCallback(
    (uris: string[]) => {
      setState((current) => (current.status === "ready" ? { status: "ready", scan: dropFound(current.scan, uris) } : current));
      choose([], uris);
    },
    [choose],
  );

  return { state, progress, chosen, choose, drop, again: () => setAttempt((value) => value + 1) };
}
