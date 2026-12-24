// The bottom panel that every action opens in, with its title and close button.
import { X } from "lucide-react";
import { useFiles } from "./context";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { sheetDescription, sheetTitles } from "./catalog";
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
            <DrawerDescription>{sheetDescription(sheet?.type)}</DrawerDescription>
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
