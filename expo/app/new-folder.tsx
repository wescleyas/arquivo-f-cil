import { useLocalSearchParams, useRouter } from "expo-router";

import { NameSheet } from "@/components/files/NameSheet";
import { useToast } from "@/components/ui/Toast";
import { createFolder, fromRoute, listFolder } from "@/lib/device-files";
import { folderNameProblem } from "@/lib/files";
import { success } from "@/lib/haptics";
import { foldersChanged } from "@/lib/pending";

export default function NewFolderSheet() {
  const uri = fromRoute(useLocalSearchParams<{ uri?: string }>().uri);
  const router = useRouter();
  const toast = useToast();

  const create = (name: string) => {
    let existing: string[] = [];
    try {
      existing = listFolder(uri).map((entry) => entry.name);
    } catch {
      existing = [];
    }
    const found = folderNameProblem(name, existing);
    if (found) return found;
    try {
      createFolder(uri, name.trim());
    } catch {
      return "Não foi possível criar a pasta aqui. O local pode estar protegido contra alterações.";
    }
    success();
    foldersChanged([uri]);
    toast.show({ message: `Pasta ${name.trim()} criada` });
    router.back();
    return null;
  };

  return <NameSheet initial="" label="Nome da pasta" submitLabel="Criar pasta" onSubmit={create} />;
}
