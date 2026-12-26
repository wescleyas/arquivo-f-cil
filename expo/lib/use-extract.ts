// Extracting a zip into the folder on screen: asks first on the phone, shows how far it is and says how it ended.
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Alert } from "react-native";

import { useToast } from "@/components/ui/Toast";

import { extractZip, isExample, listFolder, type ExtractFailure } from "./device-files";
import { parentOf, type Entry } from "./files";
import { success, tick } from "./haptics";
import { foldersChanged } from "./pending";

export type Extracting = { name: string; done: number; total: number };

const failures: Record<ExtractFailure, string> = {
  unavailable: "Atualize o aplicativo instalado para extrair arquivos zip",
  empty: "Este zip não tem arquivos para extrair",
  failed: "Não foi possível extrair. O zip pode estar danificado ou protegido por senha.",
};

/** `entries` are the items of the folder on screen; null when the screen lists files from many folders. */
export function useExtract(entries: Entry[] | null) {
  const router = useRouter();
  const toast = useToast();
  const [extracting, setExtracting] = useState<Extracting | null>(null);

  const run = useCallback(
    async (entry: Entry) => {
      setExtracting({ name: entry.name, done: 0, total: 0 });
      const folderUri = parentOf(entry.uri);
      let existing = entries;
      if (!existing) {
        try {
          existing = listFolder(folderUri, { order: "name", hidden: true });
        } catch {
          existing = [];
        }
      }
      const result = await extractZip(
        entry,
        folderUri,
        existing.map((item) => item.name),
        (progress) => setExtracting({ name: entry.name, ...progress }),
      );
      setExtracting(null);
      if (typeof result === "string") {
        toast.show({ message: failures[result] });
        return;
      }
      foldersChanged([folderUri]);
      success();
      toast.show({
        message: `${result.files} ${result.files === 1 ? "arquivo extraído" : "arquivos extraídos"} na pasta ${result.folder}`,
        action: {
          label: "Abrir",
          onPress: () => router.push({ pathname: "/folder", params: { uri: result.uri, name: result.folder } }),
        },
      });
    },
    [entries, router, toast],
  );

  /** Extracts right away: the person asked for it by name in the item's menu. */
  const extract = useCallback(
    (entry: Entry) => {
      if (extracting) return;
      tick();
      void run(entry);
    },
    [extracting, run],
  );

  /** For a tap on the zip itself: on the phone it asks first, since a tap can be a slip. */
  const offer = useCallback(
    (entry: Entry) => {
      if (isExample) {
        extract(entry);
        return;
      }
      Alert.alert(`Extrair ${entry.name}?`, "Os arquivos vão para uma pasta nova, aqui mesmo. O zip continua onde está.", [
        { text: "Cancelar", style: "cancel" },
        { text: "Extrair", onPress: () => extract(entry) },
      ]);
    },
    [extract],
  );

  return { extracting, extract, offer };
}
