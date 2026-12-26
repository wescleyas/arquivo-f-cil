// The bottom panel that every action opens in, with its title and close button.
import { X } from "lucide-react";
import { useFiles } from "./context";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { kindLabels, sheetDescription, sheetTitles } from "./catalog";
import { bytes } from "./model";
import { SheetPanel } from "./sheet-panels";

export function ActionSheet() {
  const { activeEntry, closeSheet, sheet } = useFiles();
  return (
    <Drawer
      open={!!sheet}
      onOpenChange={(open) => {
        if (!open) closeSheet();
      }}
      shouldScaleBackground={false}
    >
      <DrawerContent className="action-sheet">
        <div className="sheet-heading">
          <div>
            <DrawerTitle>
              {sheet && sheet.type !== "menu"
                ? sheetTitles[sheet.type]
                : (activeEntry?.name ?? "Arquivo")}
            </DrawerTitle>
            <DrawerDescription>
              {/* An item's menu says what the item is; the other panels, what they are for. */}
              {sheet?.type === "menu" && activeEntry
                ? activeEntry.kind === "folder"
                  ? kindLabels.folder
                  : `${kindLabels[activeEntry.kind]} · ${bytes(activeEntry.size)}`
                : sheetDescription(sheet?.type)}
            </DrawerDescription>
          </div>
          <button className="icon-button" aria-label="Fechar painel" onClick={closeSheet}>
            <X size={21} />
          </button>
        </div>
        <div className="sheet-body">{sheet && <SheetPanel sheet={sheet} />}</div>
      </DrawerContent>
    </Drawer>
  );
}
