import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { formatBytes, usedShare, type Access } from "@/lib/files";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useBandColors } from "@/lib/theme";

type Props = {
  access: Access;
  /** Whether the whole memory can be opened right now. */
  ready: boolean;
  space: { free: number; total: number } | null;
  onOpen: () => void;
  onAllow: () => void;
};

/** The band at the top of the home screen: the phone's memory, how full it is and the way in. */
export function HomeBand({ access, ready, space, onOpen, onAllow }: Props) {
  const insets = useSafeAreaInsets();
  const band = useBandColors();
  const needs = !ready && access === "needed";
  const title = ready ? (space ? `${formatBytes(space.free)} livres` : "Memória interna") : needs ? "Permita ver as pastas" : "Pastas indisponíveis";
  const line = ready
    ? space
      ? `de ${formatBytes(space.total)}`
      : null
    : needs
      ? "O Android pede uma permissão para mostrar as pastas. Na tela que abrir, ative o acesso a todos os arquivos e volte para cá."
      : "As pastas aparecem em celulares com Android 11 ou mais novo, com a versão mais recente deste aplicativo instalada.";
  const button = ready
    ? { label: "Abrir memória interna", symbol: symbolProps("folder.fill"), onPress: onOpen }
    : needs
      ? { label: "Ver as pastas do celular", symbol: symbolProps("lock.open", { android: "lock_open" }), onPress: onAllow }
      : null;
  // With the memory open the band is a short reading of the space, so the folders below fit the screen.
  if (ready && space) {
    return (
      <View style={{ backgroundColor: band.ground, paddingTop: insets.top + 12, paddingBottom: 16, paddingHorizontal: 20 }}>
        <View style={readable}>
          <View className="flex-row items-center gap-item">
            <View className="flex-1">
              <Text style={{ color: band.inkSoft, fontSize: 13, fontWeight: "600" }}>Memória interna</Text>
              <Text
                accessibilityRole="header"
                numberOfLines={1}
                style={{ color: band.ink, fontSize: 28, lineHeight: 34, fontWeight: "800", letterSpacing: -0.5, fontVariant: ["tabular-nums"] }}
              >
                {title}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Abrir memória interna"
              onPress={onOpen}
              className="min-h-[44px] flex-row items-center justify-center gap-stack rounded-full px-inset active:opacity-80"
              style={{ backgroundColor: band.button }}
            >
              <SymbolView {...symbolProps("folder.fill")} size={18} tintColor={band.buttonInk} />
              <Text style={{ color: band.buttonInk, fontSize: 15, fontWeight: "700" }}>Abrir</Text>
            </Pressable>
          </View>
          <View
            accessibilityLabel={`${Math.round(usedShare(space) * 100)}% da memória em uso`}
            style={{ height: 6, borderRadius: 3, backgroundColor: band.track, marginTop: 12, overflow: "hidden" }}
          >
            <View style={{ width: `${usedShare(space) * 100}%`, height: 6, borderRadius: 3, backgroundColor: band.ink }} />
          </View>
          <View className="flex-row" style={{ marginTop: 6 }}>
            <Text className="flex-1" style={{ color: band.inkSoft, fontSize: 13, fontVariant: ["tabular-nums"] }}>
              {formatBytes(Math.max(0, space.total - space.free))} em uso
            </Text>
            <Text style={{ color: band.inkSoft, fontSize: 13, fontVariant: ["tabular-nums"] }}>{line}</Text>
          </View>
        </View>
      </View>
    );
  }
  return (
    <View style={{ backgroundColor: band.ground, paddingTop: insets.top + 20, paddingBottom: 32, paddingHorizontal: 20 }}>
      <View style={readable}>
        <Text style={{ color: band.inkSoft, fontSize: 15, fontWeight: "600" }}>{ready && space ? "Memória interna" : "Arquivo Fácil"}</Text>
        <Text
          accessibilityRole="header"
          style={{ color: band.ink, fontSize: 34, lineHeight: 41, fontWeight: "800", letterSpacing: -0.6, marginTop: 8, fontVariant: ["tabular-nums"] }}
        >
          {title}
        </Text>
        {ready && space ? (
          <View
            accessibilityLabel={`${Math.round(usedShare(space) * 100)}% da memória em uso`}
            style={{ height: 6, borderRadius: 3, backgroundColor: band.track, marginTop: 12, overflow: "hidden" }}
          >
            <View style={{ width: `${usedShare(space) * 100}%`, height: 6, borderRadius: 3, backgroundColor: band.ink }} />
          </View>
        ) : null}
        {line ? <Text style={{ color: band.inkSoft, fontSize: 15, lineHeight: 21, marginTop: 8 }}>{line}</Text> : null}
        {button ? (
          <Pressable
            accessibilityRole="button"
            onPress={button.onPress}
            className="mt-inset min-h-[50px] flex-row items-center justify-center gap-stack self-start rounded-full px-margin active:opacity-80"
            style={{ backgroundColor: band.button }}
          >
            <SymbolView {...button.symbol} size={20} tintColor={band.buttonInk} />
            <Text style={{ color: band.buttonInk, fontSize: 17, fontWeight: "700" }}>{button.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
