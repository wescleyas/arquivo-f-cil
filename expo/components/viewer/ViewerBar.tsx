// The strips of the viewer: over the top, the way out, what is on screen, its details and the way to another app;
// over the bottom, what can be done with the file on screen.
import { SymbolView } from "expo-symbols";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { symbolProps } from "@/lib/symbols";
import { viewerColors } from "@/lib/theme";

type Props = { title: string; position: string; onClose: () => void; onDetails: () => void; onOpenOutside: () => void };

export function ViewerBar({ title, position, onClose, onDetails, onOpenOutside }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="absolute left-0 right-0 top-0 flex-row items-center gap-inline px-stack pb-stack"
      style={{ paddingTop: insets.top + 4, backgroundColor: viewerColors.scrim }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Fechar"
        onPress={onClose}
        className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("xmark")} size={22} tintColor={viewerColors.ink} />
      </Pressable>
      <View className="flex-1">
        <Text numberOfLines={1} className="text-[17px] font-semibold" style={{ color: viewerColors.ink }}>
          {title}
        </Text>
        <Text className="text-[13px]" style={{ color: viewerColors.inkSoft, fontVariant: ["tabular-nums"] }}>
          {position}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Detalhes"
        onPress={onDetails}
        className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("info.circle")} size={22} tintColor={viewerColors.ink} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Abrir em outro aplicativo"
        onPress={onOpenOutside}
        className="min-h-[44px] min-w-[44px] items-center justify-center active:opacity-60"
      >
        <SymbolView {...symbolProps("square.and.arrow.up")} size={22} tintColor={viewerColors.ink} />
      </Pressable>
    </View>
  );
}

/** The height of the row of actions, without the phone's own bar under it. */
export const VIEWER_ACTIONS_HEIGHT = 64;

type ActionsProps = { onCopy: () => void; onMove: () => void; onRename: () => void; onDelete: () => void };

/** What can be done with the photo or video on screen, the same actions a file has in its folder. */
export function ViewerActions({ onCopy, onMove, onRename, onDelete }: ActionsProps) {
  const insets = useSafeAreaInsets();
  const actions = [
    { label: "Copiar", symbol: symbolProps("doc.on.doc"), onPress: onCopy, tint: viewerColors.ink },
    { label: "Mover", symbol: symbolProps("folder", { android: "drive_file_move" }), onPress: onMove, tint: viewerColors.ink },
    { label: "Renomear", symbol: symbolProps("pencil"), onPress: onRename, tint: viewerColors.ink },
    { label: "Excluir", symbol: symbolProps("trash"), onPress: onDelete, tint: viewerColors.danger },
  ];
  return (
    <View
      className="absolute bottom-0 left-0 right-0 flex-row px-stack"
      style={{ paddingBottom: insets.bottom, backgroundColor: viewerColors.scrim }}
    >
      {actions.map((action) => (
        <Pressable
          key={action.label}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          onPress={action.onPress}
          className="flex-1 items-center justify-center gap-inline active:opacity-60"
          style={{ minHeight: VIEWER_ACTIONS_HEIGHT }}
        >
          <SymbolView {...action.symbol} size={22} tintColor={action.tint} />
          <Text className="text-[13px] font-semibold" style={{ color: action.tint }}>
            {action.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** In a list that is being cleaned, the one thing to decide about the file on screen: whether it goes. */
export function ViewerMark({ marked, onToggle }: { marked: boolean; onToggle: () => void }) {
  const insets = useSafeAreaInsets();
  const tint = marked ? viewerColors.danger : viewerColors.ink;
  return (
    <View className="absolute bottom-0 left-0 right-0 px-stack" style={{ paddingBottom: insets.bottom, backgroundColor: viewerColors.scrim }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: marked }}
        accessibilityLabel={marked ? "Desmarcar" : "Marcar para excluir"}
        onPress={onToggle}
        className="flex-row items-center justify-center gap-stack active:opacity-60"
        style={{ minHeight: VIEWER_ACTIONS_HEIGHT }}
      >
        <SymbolView {...symbolProps(marked ? "checkmark.circle" : "circle")} size={24} tintColor={tint} />
        <Text className="text-[16px] font-semibold" style={{ color: tint }}>
          {marked ? "Marcado para excluir" : "Marcar para excluir"}
        </Text>
      </Pressable>
    </View>
  );
}
