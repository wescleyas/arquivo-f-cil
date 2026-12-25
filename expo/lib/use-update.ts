// Looks for a newer published version when the app opens and when the person comes back to it, a few times a day.
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { useCallback, useEffect, useState } from "react";
import { AppState } from "react-native";

import { UPDATE_REPO } from "./update-source";
import { readRelease, shouldNotify, type Release } from "./updates";

const DISMISSED_KEY = "arquivo-facil/versao-adiada";
const CHECK_EVERY = 6 * 60 * 60 * 1000;

const installed = Constants.expoConfig?.version ?? "0";
let lastCheck = 0;
let latest: Release | null = null;

async function check(): Promise<Release | null> {
  if (!UPDATE_REPO || Date.now() - lastCheck < CHECK_EVERY) return latest;
  try {
    const answer = await fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
    });
    // Only an answer counts as a look: without a connection the next opening tries again.
    if (answer.ok || answer.status === 404) lastCheck = Date.now();
    if (answer.ok) latest = readRelease(await answer.json(), UPDATE_REPO);
  } catch {
    // Without a connection the app simply does not check.
  }
  return latest;
}

/** The newer version to tell the person about, if any, and the way to put the notice off until the next one. */
export function useUpdate(): { release: Release | null; dismiss: () => void } {
  const [release, setRelease] = useState<Release | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);

  useEffect(() => {
    if (!UPDATE_REPO) return;
    let live = true;
    const look = () => {
      void check().then((found) => {
        if (live) setRelease(found);
      });
    };
    AsyncStorage.getItem(DISMISSED_KEY)
      .then((saved) => {
        if (live) setDismissed(saved);
      })
      .catch(() => {
        // The notice shows again.
      })
      .finally(look);
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") look();
    });
    return () => {
      live = false;
      appState.remove();
    };
  }, []);

  const dismiss = useCallback(() => {
    if (!release) return;
    setDismissed(release.version);
    AsyncStorage.setItem(DISMISSED_KEY, release.version).catch(() => {
      // Put off until the app closes.
    });
  }, [release]);

  return { release: shouldNotify(release, installed, dismissed) ? release : null, dismiss };
}
