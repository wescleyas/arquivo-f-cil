// Deleting, written once for the folder screen and the viewer: the items go to the trash at once, with Undo.
// Only what already sits in the trash is deleted for good, and that asks first.
import { useCallback } from "react";
import { Alert } from "react-native";

import { useToast } from "@/components/ui/Toast";

import { isExample } from "./device-files";
import { isAtOrUnder, itemsLabel, type Entry, type Trashed } from "./files";
import { impact } from "./haptics";
import { foldersChanged, setPending, usePending } from "./pending";
import { isInTrash, restoreTrashed, trashEntry } from "./trash";

/** Deletes items. `after` runs once the deletion was tried, whatever came of it. */
export function useRemove(after?: () => void) {
  const toast = useToast();
  const pending = usePending();
  return useCallback(
    (targets: Entry[]) => {
      if (targets.length === 0) return;
      const run = () => {
        const kept: Trashed[] = [];
        const done: Entry[] = [];
        for (const entry of targets) {
          try {
            const trashed = trashEntry(entry);
            if (trashed) kept.push(trashed);
            done.push(entry);
          } catch {
            // Counted below as not deleted.
          }
        }
        after?.();
        foldersChanged();
        if (done.length === 0) {
          toast.show({ message: "Não foi possível excluir. O local pode estar protegido contra alterações." });
          return;
        }
        if (pending?.items.some((item) => done.some((entry) => isAtOrUnder(item.uri, entry.uri)))) setPending(null);
        impact();
        const all = done.length === targets.length;
        const one = done.length === 1;
        toast.show({
          message: !all
            ? `${done.length} de ${targets.length} itens excluídos. Os outros estão protegidos contra alterações.`
            : kept.length > 0
              ? `${itemsLabel(done)} ${one ? "foi" : "foram"} para a lixeira`
              : `${itemsLabel(done)} ${one ? "excluído" : "excluídos"}`,
          action:
            kept.length > 0
              ? {
                  label: "Desfazer",
                  onPress: () => {
                    for (const item of kept) {
                      try {
                        restoreTrashed(item);
                      } catch {
                        // It stays in the trash, where it can still be restored.
                      }
                    }
                    foldersChanged();
                  },
                }
              : undefined,
        });
      };
      // What is in the trash is deleted for good, so that asks first; everything else can be brought back.
      if (isExample || !targets.some((entry) => isInTrash(entry.uri))) {
        run();
        return;
      }
      Alert.alert(`Excluir ${itemsLabel(targets)} de vez?`, "O que já está na lixeira é apagado do aparelho. Não dá para desfazer.", [
        { text: "Cancelar", style: "cancel" },
        { text: "Excluir", style: "destructive", onPress: run },
      ]);
    },
    [after, pending, toast],
  );
}
