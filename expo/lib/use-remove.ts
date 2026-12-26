// Deleting, written once for the folder screen, the viewer and the cleaning tools: the items go to the trash at
// once, with Undo. Only what already sits in the trash is deleted for good, and that asks first.
import { useCallback } from "react";
import { Alert } from "react-native";

import { useToast } from "@/components/ui/Toast";

import { isExample } from "./device-files";
import { isAtOrUnder, itemsLabel, type Trashed } from "./files";
import { impact } from "./haptics";
import { foldersChanged, setPending, usePending } from "./pending";
import { isInTrash, restoreTrashed, trashEntries } from "./trash";

type Item = { uri: string; name: string; isFolder: boolean };

/** Deletes items. `after` runs once the deletion was tried, with the items that went. */
export function useRemove(after?: (done: Item[]) => void) {
  const toast = useToast();
  const pending = usePending();
  return useCallback(
    (targets: Item[]) => {
      if (targets.length === 0) return;
      const run = async () => {
        let kept: Trashed[] = [];
        let done: Item[] = [];
        let unavailable = false;
        try {
          ({ kept, done } = await trashEntries(targets));
        } catch (error) {
          unavailable = error instanceof Error && error.message === "unavailable";
        }
        after?.(done);
        const where = done.map((entry) => entry.uri);
        foldersChanged(where);
        if (done.length === 0) {
          toast.show({
            message: unavailable
              ? "Instale a versão mais recente do aplicativo para excluir"
              : "Não foi possível excluir. O Android protege as pastas internas de outros aplicativos.",
          });
          return;
        }
        if (pending?.items.some((item) => done.some((entry) => isAtOrUnder(item.uri, entry.uri)))) setPending(null);
        impact();
        const all = done.length === targets.length;
        const one = done.length === 1;
        toast.show({
          message: !all
            ? `${done.length} de ${targets.length} itens excluídos. Os outros são protegidos pelo Android.`
            : kept.length > 0
              ? `${itemsLabel(done)} ${one ? "foi" : "foram"} para a lixeira`
              : `${itemsLabel(done)} ${one ? "excluído" : "excluídos"}`,
          action:
            kept.length > 0
              ? {
                  label: "Desfazer",
                  onPress: () => {
                    void (async () => {
                      for (const item of kept) {
                        try {
                          await restoreTrashed(item);
                        } catch {
                          // It stays in the trash, where it can still be restored.
                        }
                      }
                      foldersChanged(where);
                    })();
                  },
                }
              : undefined,
        });
      };
      // What is in the trash is deleted for good, so that asks first; everything else can be brought back.
      if (isExample || !targets.some((entry) => isInTrash(entry.uri))) {
        void run();
        return;
      }
      Alert.alert(`Excluir ${itemsLabel(targets)} de vez?`, "O que já está na lixeira é apagado do aparelho. Não dá para desfazer.", [
        { text: "Cancelar", style: "cancel" },
        { text: "Excluir", style: "destructive", onPress: () => void run() },
      ]);
    },
    [after, pending, toast],
  );
}
