import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { pendriveCopy, type Pendrive } from "@/lib/files";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useBandColors } from "@/lib/theme";

type Props = { pendrive: Pendrive; detects: boolean; onOpen: () => void };

/** The band at the top of the home screen: its lamp lights when a pendrive is connected, with the way in. */
export function PendriveBand({ pendrive, detects, onOpen }: Props) {
  const insets = useSafeAreaInsets();
  const bandColors = useBandColors();
  const connected = pendrive.state === "connected";
  const { status, title, line } = pendriveCopy(pendrive, detects);
  return (
    <View
      style={{
        backgroundColor: bandColors.ground,
        paddingTop: insets.top + 20,
        paddingBottom: 32,
        paddingHorizontal: 20,
      }}
    >
      <View style={readable}>
        <View className="flex-row items-center gap-stack">
          <View
            style={{
              width: 20,
              height: 20,
              borderRadius: 10,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: connected ? bandColors.lampHalo : bandColors.ground,
            }}
          >
            <View
              style={{
                width: 12,
                height: 12,
                borderRadius: 6,
                backgroundColor: connected ? bandColors.lamp : bandColors.ground,
                borderWidth: connected ? 0 : 1.5,
                borderColor: bandColors.ring,
              }}
            />
          </View>
          <Text style={{ color: bandColors.inkSoft, fontSize: 15, fontWeight: "600" }}>{status}</Text>
        </View>
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          style={{ color: bandColors.ink, fontSize: 34, lineHeight: 41, fontWeight: "800", letterSpacing: -0.6, marginTop: 8 }}
        >
          {title}
        </Text>
        {line ? (
          <Text style={{ color: bandColors.inkSoft, fontSize: 15, lineHeight: 21, marginTop: 8 }}>{line}</Text>
        ) : null}
        {connected ? (
          <Pressable
            accessibilityRole="button"
            onPress={onOpen}
            className="mt-inset min-h-[50px] flex-row items-center justify-center gap-stack self-start rounded-full px-margin active:opacity-80"
            style={{ backgroundColor: bandColors.button }}
          >
            <SymbolView {...symbolProps("externaldrive.fill", { android: "usb" })} size={20} tintColor={bandColors.buttonInk} />
            <Text style={{ color: bandColors.buttonInk, fontSize: 17, fontWeight: "700" }}>Abrir pendrive</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
