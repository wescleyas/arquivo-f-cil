import { useLocalSearchParams, useRouter } from "expo-router";

import { NameSheet } from "@/components/files/NameSheet";
import { useToast } from "@/components/ui/Toast";
import { fromRoute, listFolder, renameEntry } from "@/lib/device-files";
import { isAtOrUnder, renameProblem } from "@/lib/files";
import { success } from "@/lib/haptics";
import { foldersChanged, setPending, usePending } from "@/lib/pending";

export default function RenameSheet() {
  const params = useLocalSearchParams<{ uri?: string; parentUri?: string; name?: string; folder?: string }>();
  const uri = fromRoute(params.uri);
  const parentUri = fromRoute(params.parentUri);
  const current = params.name ?? "";
  const router = useRouter();
  const toast = useToast();
  const pending = usePending();

  const rename = (text: string) => {
    const name = text.trim();
    if (name === current) {
      router.back();
      return null;
    }
    let existing: string[] = [];
    try {
      existing = listFolder(parentUri).map((entry) => entry.name);
    } catch {
      existing = [];
    }
    const found = renameProblem(name, current, existing);
    if (found) return found;
    try {
      renameEntry({ uri, isFolder: params.folder === "1" }, parentUri, name);
    } catch {
      return "Não foi possível renomear. O local pode estar protegido contra alterações.";
    }
    // Something waiting to be pasted under its old name no longer exists there.
    if (pending?.items.some((item) => isAtOrUnder(item.uri, uri))) setPending(null);
    success();
    foldersChanged([uri]);
    toast.show({ message: `Renomeado para ${name}` });
    router.back();
    return null;
  };

  return <NameSheet initial={current} label="Novo nome" submitLabel="Renomear" onSubmit={rename} />;
}
