// Deleting, written once for the folder screen and the viewer: it asks first on the phone, which has no trash,
// and offers Undo in the example, which can put things back.
import { useCallback } from "react";
import { Alert } from "react-native";

import { useToast } from "@/components/ui/Toast";

import { isExample, removeEntry } from "./device-files";
import { isAtOrUnder, itemsLabel, type Entry } from "./files";
import { impact } from "./haptics";
import { foldersChanged, setPending, usePending } from "./pending";

/** Deletes items of a folder. `after` runs once the deletion was tried, whatever came of it. */
export function useRemove(parentUri: string, after?: () => void) {
  const toast = useToast();
  const pending = usePending();
  return useCallback(
    (targets: Entry[]) => {
      if (targets.length === 0) return;
      const run = () => {
        const undos: (() => void)[] = [];
        const done: Entry[] = [];
        for (const entry of targets) {
          try {
            const undo = removeEntry(entry, parentUri);
            if (undo) undos.unshift(undo);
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
        toast.show({
          message: all
            ? `${itemsLabel(done)} ${done.length === 1 ? "excluído" : "excluídos"}`
            : `${done.length} de ${targets.length} itens excluídos. Os outros estão protegidos contra alterações.`,
          action:
            undos.length > 0
              ? {
                  label: "Desfazer",
                  onPress: () => {
                    for (const undo of undos) undo();
                    foldersChanged();
                  },
                }
              : undefined,
        });
      };
      // The phone has no trash, so a real deletion asks first; the example can be put back.
      if (isExample) {
        run();
        return;
      }
      const one = targets.length === 1 ? targets[0] : undefined;
      Alert.alert(
        `Excluir ${itemsLabel(targets)}?`,
        one
          ? one.isFolder
            ? "A pasta e tudo o que está nela serão apagados do aparelho. Não dá para desfazer."
            : "O arquivo será apagado do aparelho. Não dá para desfazer."
          : "Os itens selecionados, com tudo o que está nas pastas, serão apagados do aparelho. Não dá para desfazer.",
        [
          { text: "Cancelar", style: "cancel" },
          { text: "Excluir", style: "destructive", onPress: run },
        ],
      );
    },
    [after, parentUri, pending, toast],
  );
}
