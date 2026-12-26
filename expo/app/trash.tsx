import { Stack, useIsFocused } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ListRenderItem } from "react-native";
import { Alert, FlatList, Platform, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { RowDivider, ItemRow } from "@/components/files/rows";
import { AnchoredMenu } from "@/components/native/AnchoredMenu";
import { HeaderActions } from "@/components/native/HeaderActions";
import { useToast } from "@/components/ui/Toast";
import { isExample, phoneRoot } from "@/lib/device-files";
import { kindSymbols } from "@/lib/file-symbols";
import { kindOf, locationLabel, shortDate, shortTime, type Trashed } from "@/lib/files";
import { impact, success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { foldersChanged, useFoldersVersion } from "@/lib/pending";
import { symbolProps } from "@/lib/symbols";
import { space, useKindColors, useThemeColors } from "@/lib/theme";
import { emptyTrash, listTrash, purgeTrashed, restoreTrashed } from "@/lib/trash";

/** Asks before something is deleted for good; the example, which holds nothing real, goes ahead. */
function confirm(title: string, message: string, action: string, run: () => void) {
  if (isExample) {
    run();
    return;
  }
  Alert.alert(title, message, [
    { text: "Cancelar", style: "cancel" },
    { text: action, style: "destructive", onPress: run },
  ]);
}

function TrashRow({ item, root, onRestore, onPurge }: { item: Trashed; root: string | null; onRestore: (item: Trashed) => void; onPurge: (item: Trashed) => void }) {
  const colors = useThemeColors();
  const kindColors = useKindColors();
  const [open, setOpen] = useState(false);
  const kind = kindOf(item.name, item.isFolder);
  return (
    <ItemRow
      symbol={kindSymbols[kind]}
      tint={kindColors[kind]}
      title={item.name}
      subtitle={`Estava em ${locationLabel(item.from, root).split(" › ").pop() ?? ""}`}
      meta={item.at ? shortDate(item.at) : null}
      metaNote={item.at ? shortTime(item.at) : null}
      label={`Opções de ${item.name}`}
      onPress={() => setOpen(true)}
      trailing={
        <View className="min-h-[44px] min-w-[44px] items-center justify-center">
          <SymbolView {...symbolProps("ellipsis")} size={20} tintColor={colors.mutedForeground} />
          <AnchoredMenu
            open={open}
            onClose={() => setOpen(false)}
            items={[
              { label: "Restaurar", icon: "arrow.uturn.backward", onPress: () => onRestore(item) },
              { label: "Excluir de vez", icon: "trash", destructive: true, onPress: () => onPurge(item) },
            ]}
          />
        </View>
      }
    />
  );
}

/** What was deleted, waiting to be put back where it was or deleted for good. */
export default function TrashScreen() {
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const focused = useIsFocused();
  const version = useFoldersVersion();
  const root = useMemo(() => phoneRoot(), []);
  // Read again whenever a folder changes and each time the screen comes back.
  const [items, setItems] = useState<Trashed[]>([]);
  useEffect(() => {
    if (!focused) return;
    let live = true;
    void listTrash().then((listed) => {
      if (live) setItems(listed);
    });
    return () => {
      live = false;
    };
  }, [version, focused]);

  const restore = useCallback(
    (item: Trashed) => {
      void restoreTrashed(item)
        .then((folder) => {
          success();
          toast.show({ message: `${item.name} voltou para ${locationLabel(folder, root)}` });
        })
        .catch(() => toast.show({ message: "Não foi possível restaurar. O local de origem pode estar protegido pelo Android." }))
        .finally(foldersChanged);
    },
    [root, toast],
  );

  const purge = useCallback(
    (item: Trashed) =>
      confirm(`Excluir ${item.name} de vez?`, "O item será apagado do aparelho. Não dá para desfazer.", "Excluir", () => {
        void purgeTrashed([item])
          .then(() => {
            impact();
            toast.show({ message: `${item.name} excluído de vez` });
          })
          .catch(() => toast.show({ message: "Não foi possível excluir este item" }))
          .finally(foldersChanged);
      }),
    [toast],
  );

  const empty = () =>
    confirm("Esvaziar a lixeira?", "Tudo o que está na lixeira será apagado do aparelho. Não dá para desfazer.", "Esvaziar", () => {
      void emptyTrash()
        .then(() => {
          impact();
          toast.show({ message: "Lixeira esvaziada" });
        })
        .catch(() => toast.show({ message: "Não foi possível esvaziar a lixeira" }))
        .finally(foldersChanged);
    });

  const renderItem = useCallback<ListRenderItem<Trashed>>(
    ({ item }) => <TrashRow item={item} root={root} onRestore={restore} onPurge={purge} />,
    [purge, restore, root],
  );

  return (
    // The list ends above the phone's own bar at the bottom, so nothing scrolls underneath it.
    <View className="flex-1 bg-background" style={{ paddingBottom: insets.bottom }}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: "Lixeira",
          headerBackTitle: "Voltar",
          headerShadowVisible: false,
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.foreground },
          headerStyle: Platform.OS === "web" ? { backgroundColor: colors.background } : undefined,
        }}
      />
      <HeaderActions
        tint={colors.primary}
        actions={items.length > 0 ? [{ icon: "trash", label: "Esvaziar a lixeira", onPress: empty }] : []}
      />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: 24, paddingTop: space.stack }}
        ItemSeparatorComponent={RowDivider}
        ListHeaderComponent={
          items.length > 0 ? (
            <View style={readable} className="px-margin pb-stack">
              <Text className="text-[13px] leading-[18px] text-muted-foreground">
                O que você exclui fica aqui, ocupando espaço, até ser restaurado ou a lixeira ser esvaziada.
              </Text>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={readable} className="px-margin pt-group">
            <Text className="text-[15px] leading-[21px] text-muted-foreground">
              A lixeira está vazia. O que você excluir nas pastas vem para cá e pode ser restaurado.
            </Text>
          </View>
        }
        renderItem={renderItem}
      />
    </View>
  );
}
