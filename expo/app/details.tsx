import { useLocalSearchParams } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { fromRoute, rootUriOf } from "@/lib/device-files";
import { formatBytes, kindLabel, locationLabel, longDate, countLabel } from "@/lib/files";
import { readable } from "@/lib/layout";
import { useFolderStats } from "@/lib/use-folder-stats";
import { useVolumes } from "@/lib/use-volumes";

function Fact({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View className={last ? "gap-inline py-item" : "gap-inline border-b-hairline border-border py-item"}>
      <Text className="text-[13px] font-semibold text-muted-foreground">{label}</Text>
      <Text selectable className="text-[17px] leading-[23px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
        {value}
      </Text>
    </View>
  );
}

/** Everything the app knows about one file or folder: its name, kind, size, date and where it sits. */
export default function DetailsSheet() {
  const params = useLocalSearchParams<{ uri?: string; parentUri?: string; name?: string; folder?: string; size?: string; modified?: string }>();
  const insets = useSafeAreaInsets();
  const isFolder = params.folder === "1";
  const name = params.name ?? "";
  const phone = useVolumes()?.volumes.find((volume) => volume.primary);
  const stats = useFolderStats(isFolder && params.uri ? fromRoute(params.uri) : null, true);
  const size = isFolder
    ? stats === undefined
      ? "Calculando…"
      : stats?.size != null
        ? formatBytes(stats.size)
        : null
    : params.size
      ? formatBytes(Number(params.size))
      : null;
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: insets.bottom + 20, paddingTop: 4 }}>
      <View style={readable} className="px-margin">
        <Fact label="Nome" value={name} />
        <Fact label="Tipo" value={kindLabel(name, isFolder)} />
        {size ? <Fact label="Tamanho" value={size} /> : null}
        {isFolder && stats ? <Fact label="Conteúdo" value={countLabel(stats.items)} /> : null}
        {params.modified ? <Fact label="Modificado em" value={longDate(Number(params.modified))} /> : null}
        <Fact last label="Local" value={locationLabel(fromRoute(params.parentUri), phone ? rootUriOf(phone) : null)} />
      </View>
    </ScrollView>
  );
}
