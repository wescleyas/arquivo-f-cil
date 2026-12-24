import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/Toast";
import { createFolder, listFolder } from "@/lib/device-files";
import { folderNameProblem } from "@/lib/files";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";
import { foldersChanged } from "@/lib/pending";

export default function NewFolderSheet() {
  const { uri = "" } = useLocalSearchParams<{ uri?: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const create = () => {
    let existing: string[] = [];
    try {
      existing = listFolder(uri).map((entry) => entry.name);
    } catch {
      existing = [];
    }
    const found = folderNameProblem(name, existing);
    if (found) {
      setProblem(found);
      return;
    }
    try {
      createFolder(uri, name.trim());
    } catch {
      setProblem("Não foi possível criar a pasta aqui. O local pode estar protegido contra alterações.");
      return;
    }
    success();
    foldersChanged();
    toast.show({ message: `Pasta ${name.trim()} criada` });
    router.back();
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      {...keyboardScrollProps}
      contentContainerStyle={{ paddingBottom: insets.bottom + 20, paddingTop: 16 }}
    >
      <View style={readable} className="gap-item px-margin">
        <Input
          autoFocus
          accessibilityLabel="Nome da pasta"
          placeholder="Nome da pasta"
          value={name}
          onChangeText={(text) => {
            setName(text);
            setProblem(null);
          }}
          returnKeyType="done"
          onSubmitEditing={create}
          className="min-h-[50px] text-[17px]"
        />
        {problem ? <Text className="text-[15px] leading-[21px] text-destructive">{problem}</Text> : null}
        <Button onPress={create} className="min-h-[50px] rounded-full">
          Criar pasta
        </Button>
      </View>
    </ScrollView>
  );
}
