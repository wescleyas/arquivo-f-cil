import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { readable } from "@/lib/layout";
import { keyboardScrollProps } from "@/lib/motion";

type Props = {
  /** The name the field starts with; empty for something new. */
  initial: string;
  label: string;
  submitLabel: string;
  /** Tries the name; answers what is wrong with it in the person's words, or null once it is done. */
  onSubmit: (name: string) => string | null;
};

/** The sheet that asks for a name: one field, what is wrong with it beside it, and the button that settles it. */
export function NameSheet({ initial, label, submitLabel, onSubmit }: Props) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(initial);
  const [problem, setProblem] = useState<string | null>(null);
  const submit = () => setProblem(onSubmit(name));
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      {...keyboardScrollProps}
      contentContainerStyle={{ paddingBottom: insets.bottom + 20, paddingTop: 16 }}
    >
      <View style={readable} className="gap-item px-margin">
        <Input
          autoFocus
          accessibilityLabel={label}
          placeholder={label}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setProblem(null);
          }}
          autoCorrect={false}
          returnKeyType="done"
          onSubmitEditing={submit}
          className="min-h-[50px] text-[17px]"
        />
        {problem ? <Text className="text-[15px] leading-[21px] text-destructive">{problem}</Text> : null}
        <Button onPress={submit} className="min-h-[50px] rounded-full">
          {submitLabel}
        </Button>
      </View>
    </ScrollView>
  );
}
