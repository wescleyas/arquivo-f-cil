import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ListRenderItem } from "react-native";
import { FlatList, Platform, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Chips, GroupHeader, REMOVE_BAR_HEIGHT, RemoveBar } from "@/components/files/CleanupParts";
import { SelectMark } from "@/components/files/entry-parts";
import { FolderLoading } from "@/components/files/FolderStates";
import { ItemRow, RowDivider } from "@/components/files/rows";
import { HeaderActions } from "@/components/native/HeaderActions";
import { useToastClearance } from "@/components/ui/Toast";
import { toolOf, type ScanProgress, type Section } from "@/lib/cleanup";
import { detailsRoute } from "@/lib/details-route";
import { kindSymbols } from "@/lib/file-symbols";
import { ageSteps, findingsToView, formatBytes, freedLabel, hasPreview, isLargeAndOld, kindOf, parentOf, shortDate, shortTime, sizeSteps, spreadLabel, type Finding } from "@/lib/files";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { space, useKindColors, useThemeColors } from "@/lib/theme";
import { useCleanup } from "@/lib/use-cleanup";
import { useRemove } from "@/lib/use-remove";
import { setViewerMarks, showInViewer } from "@/lib/viewer-list";

/** A line of the list: the title of a block of findings, or one finding. */
type Row = { key: string; section: Section; item?: Finding };

const sizeOptions = sizeSteps.map((step) => ({ label: step.label, value: step.bytes }));
const ageOptions = ageSteps.map((step) => ({ label: step.label, value: step.days }));

const progressLine = (progress: ScanProgress | null) => {
  if (!progress || progress.step === "files") return "Lendo as pastas do celular…";
  const far = progress.total > 0 ? ` ${progress.done} de ${progress.total}` : "";
  if (progress.step === "copies") return `Comparando o conteúdo dos arquivos…${far}`;
  return progress.step === "verify" ? `Confirmando as cópias…${far}` : `Comparando as fotos…${far}`;
};

const emptyLines = {
  duplicates: "Nenhum arquivo repetido foi encontrado no celular.",
  large: "Nenhum arquivo deste tamanho e desta idade foi encontrado.",
  leftovers: "Nenhuma pasta vazia nem arquivo temporário foi encontrado.",
};

type FindingRowProps = {
  item: Finding;
  best: boolean;
  chosen: boolean;
  dated: boolean;
  onToggle: (item: Finding) => void;
  /** Opens a photo or a video to be looked at; other items have nothing to show and are marked by a tap. */
  onView: (item: Finding) => void;
  onDetails: (item: Finding) => void;
};

const FindingRow = ({ item, best, chosen, dated, onToggle, onView, onDetails }: FindingRowProps) => {
  const kindColors = useKindColors();
  const kind = kindOf(item.name, item.isFolder);
  const viewable = !item.isFolder && hasPreview(item.name);
  const preview = useMemo(
    () => (viewable ? (item.preview ? { uri: item.preview, video: false } : { uri: item.uri, video: kind === "video" }) : undefined),
    [item, kind, viewable],
  );
  return (
    <ItemRow
      symbol={kindSymbols[kind]}
      tint={kindColors[kind]}
      title={item.name}
      preview={preview}
      subtitle={spreadLabel(item.isFolder && item.size === 0 ? "Vazia" : formatBytes(item.size), item.uri)}
      meta={best ? "Manter" : dated && item.modified ? shortDate(item.modified) : null}
      metaNote={!best && dated && item.modified ? shortTime(item.modified) : null}
      label={viewable ? `Ver ${item.name}` : `${chosen ? "Desmarcar" : "Marcar"} ${item.name}`}
      selected={chosen}
      onPress={() => (viewable ? onView(item) : onToggle(item))}
      onLongPress={() => onDetails(item)}
      trailing={
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: chosen }}
          accessibilityLabel={`${chosen ? "Desmarcar" : "Marcar"} ${item.name}`}
          onPress={() => onToggle(item)}
          className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
        >
          <SelectMark selected={chosen} />
        </Pressable>
      }
    />
  );
};

/** One cleaning tool: it searches the memory, shows what it found and sends what the person chooses to the trash. */
export default function CleanupScreen() {
  const params = useLocalSearchParams<{ tool?: string }>();
  const tool = toolOf(params.tool);
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const router = useRouter();
  const { state, progress, chosen, choose, drop, again } = useCleanup(tool.key);
  const [minSize, setMinSize] = useState<number>(sizeSteps[1].bytes);
  const [days, setDays] = useState<number>(ageSteps[0].days);
  const [busy, setBusy] = useState(false);
  const large = tool.key === "large";

  // What is on screen: the large-files tool shows only what passes its filters.
  const sections = useMemo(() => {
    if (state.status !== "ready") return [];
    if (!large) return state.scan.sections;
    const now = Date.now();
    return state.scan.sections
      .map((section) => ({ ...section, items: section.items.filter((item) => isLargeAndOld(item, minSize, days, now)) }))
      .filter((section) => section.items.length > 0);
  }, [days, large, minSize, state]);
  const rows = useMemo(
    () =>
      sections.flatMap((section): Row[] => [
        ...(section.title ? [{ key: `title:${section.key}`, section }] : []),
        ...section.items.map((item) => ({ key: item.uri, section, item })),
      ]),
    [sections],
  );
  // Only what is on screen can be removed: a file a filter hides stays where it is.
  const picked = useMemo(() => sections.flatMap((section) => section.items).filter((item) => chosen.has(item.uri)), [chosen, sections]);
  useToastClearance(state.status === "ready" ? REMOVE_BAR_HEIGHT + 16 : 0);

  const remove = useRemove(
    useCallback(
      (done: { uri: string }[]) => {
        setBusy(false);
        drop(done.map((item) => item.uri));
      },
      [drop],
    ),
  );

  const toggle = useCallback(
    (item: Finding) => {
      tick();
      if (chosen.has(item.uri)) choose([], [item.uri]);
      else choose([item.uri]);
    },
    [choose, chosen],
  );
  // The viewer marks and unmarks the file it shows: it is told what is marked and how to change it.
  const toggleUri = useCallback(
    (uri: string) => {
      if (chosen.has(uri)) choose([], [uri]);
      else choose([uri]);
    },
    [choose, chosen],
  );
  useEffect(() => setViewerMarks(chosen, toggleUri), [chosen, toggleUri]);
  useEffect(() => () => setViewerMarks(new Set(), null), []);
  // A photo or a video opens among the others of its block, so copies are compared by swiping from one to the next.
  const view = useCallback(
    (item: Finding, among: Finding[]) => {
      showInViewer(findingsToView(among));
      router.push({ pathname: "/viewer", params: { uri: item.uri, list: "1" } });
    },
    [router],
  );
  const details = useCallback(
    (item: Finding) => router.push(detailsRoute({ ...item, details: () => ({ size: item.size, modified: item.modified }) }, parentOf(item.uri))),
    [router],
  );

  const renderItem = useCallback<ListRenderItem<Row>>(
    ({ item: row }) => {
      const { section, item } = row;
      if (item) {
        return <FindingRow item={item} best={section.best === item.uri} chosen={chosen.has(item.uri)} dated={large} onToggle={toggle} onView={(found) => view(found, section.items)} onDetails={details} />;
      }
      // Copies keep their best one; any other block is taken or left whole.
      const spare = section.items.filter((found) => found.uri !== section.best).map((found) => found.uri);
      const all = spare.every((uri) => chosen.has(uri));
      return (
        <GroupHeader
          title={section.title ?? ""}
          action={all ? "Desmarcar" : section.best ? "Manter a melhor" : "Marcar tudo"}
          onAction={() => {
            tick();
            if (all) choose([], spare);
            else choose(spare, section.best ? [section.best] : []);
          }}
        />
      );
    },
    [choose, chosen, details, large, toggle, view],
  );

  const filters = large ? (
    <View style={readable} className="gap-item px-margin pb-item">
      <Chips label="Maiores que" options={sizeOptions} value={minSize} onChange={setMinSize} />
      <Chips label="Sem alteração há mais de" options={ageOptions} value={days} onChange={setDays} />
    </View>
  ) : undefined;

  return (
    <View className="flex-1 bg-background" style={{ paddingBottom: insets.bottom }}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: tool.title,
          headerBackTitle: "Voltar",
          headerShadowVisible: false,
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.foreground },
          headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
        }}
      />
      <HeaderActions tint={colors.primary} actions={state.status === "ready" ? [{ icon: "arrow.clockwise", label: "Procurar de novo", onPress: again }] : []} />
      <FlatList
        data={rows}
        keyExtractor={(row) => row.key}
        contentInsetAdjustmentBehavior="automatic"
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={5}
        contentContainerStyle={{ paddingBottom: 24 + (state.status === "ready" ? REMOVE_BAR_HEIGHT + 40 : 0), paddingTop: space.stack }}
        ItemSeparatorComponent={RowDivider}
        ListHeaderComponent={state.status === "ready" ? filters : undefined}
        ListEmptyComponent={
          state.status === "scanning" ? (
            <View>
              <View style={readable} className="px-margin pb-item">
                <Text className="text-[15px] leading-[21px] text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                  {progressLine(progress)}
                </Text>
              </View>
              <FolderLoading />
            </View>
          ) : state.status === "ready" ? (
            <View style={readable} className="px-margin pt-item">
              <Text className="text-[15px] leading-[21px] text-muted-foreground">{emptyLines[tool.key]}</Text>
            </View>
          ) : (
            <View style={readable} className="gap-item px-margin pt-group">
              <Text className="text-[22px] font-bold text-foreground">
                {state.status === "unavailable" ? "Ferramenta indisponível" : "A procura não terminou"}
              </Text>
              <Text className="text-[15px] leading-[21px] text-muted-foreground">
                {state.status === "unavailable"
                  ? "Instale a versão mais recente do aplicativo para usar as ferramentas de limpeza."
                  : "Não foi possível ler a memória do celular até o fim. Confira se o acesso às pastas continua permitido na tela inicial."}
              </Text>
              {state.status === "error" ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={again}
                  className="mt-stack min-h-[50px] items-center justify-center self-start rounded-full bg-primary px-margin active:opacity-80"
                >
                  <Text className="text-[17px] font-semibold text-primary-foreground">Tentar de novo</Text>
                </Pressable>
              ) : null}
            </View>
          )
        }
        renderItem={renderItem}
      />
      {state.status === "ready" && rows.length > 0 ? (
        <RemoveBar
          line={picked.length > 0 ? freedLabel(picked) : tool.key === "leftovers" ? "Marque o que pode sair" : "Toque para ver · marque o que pode sair"}
          busy={busy}
          enabled={picked.length > 0}
          onRemove={() => {
            setBusy(true);
            remove(picked);
          }}
        />
      ) : null}
    </View>
  );
}
