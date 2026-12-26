// The state of the file manager and everything a person can do in it. The screens only read from here.
import { useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { toast } from "sonner";
import { tabOf, type SheetType } from "./catalog";
import { makeDemo } from "./demo";
import { directoryPicker, importDirectory, importFileList } from "./local-import";
import {
  breadcrumb,
  createEntry,
  descendants,
  moveConflict,
  nameProblem,
  planCopies,
  restoreField,
  ROOT,
  tally,
  trashEntries,
  validDestination,
  visibleEntries,
  type Entry,
  type Tab,
  type ViewMode,
} from "./model";
import { blobFor, deleteBlob, downloadBlob, loadState, putBlob, saveState } from "./storage";
import { useEntryGestures } from "./use-entry-gestures";

export type SearchState = {
  tab?: string | undefined;
  folder?: string | undefined;
  q?: string | undefined;
  type?: string | undefined;
  sort?: string | undefined;
};
export type Sheet = { type: SheetType; ids: string[] };

const HISTORY_SIZE = 6;
const HISTORY_DELAY_MS = 800;
const isAbort = (e: unknown) => (e as DOMException).name === "AbortError";

export function useFileManager(search: SearchState, updateSearch: (patch: SearchState) => void) {
  const [entries, setEntries] = useState<Entry[]>(makeDemo);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<ViewMode>("grid");
  const [dark, setDark] = useState(false);
  const [demo, setDemo] = useState(true);
  const [history, setHistory] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Entry | null>(null);
  const [mobileSearch, setMobileSearch] = useState(false);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);

  const tab: Tab = tabOf(search.tab);
  const folder = search.folder ?? ROOT;
  const query = search.q ?? "";
  const filter = search.type ?? "";
  const sort = search.sort ?? "name";
  // What the screen lists and counts is worked out again only when the items or the way of looking at them change,
  // not on every letter typed in a panel or every item marked.
  const activeFolder = useMemo(
    () => entries.find((e) => e.id === folder && !e.trashed),
    [entries, folder],
  );
  const all = useMemo(
    () => visibleEntries(entries, tab, folder, query, filter, sort),
    [entries, tab, folder, query, filter, sort],
  );
  const folders = useMemo(() => all.filter((e) => e.kind === "folder"), [all]);
  const files = useMemo(() => all.filter((e) => e.kind !== "folder"), [all]);
  const counts = useMemo(() => tally(entries), [entries]);
  const crumbs = useMemo(() => breadcrumb(entries, activeFolder), [entries, activeFolder]);
  const activeEntry = entries.find((e) => e.id === sheet?.ids[0]);

  // Saved state is read after the first draw and written back on every change.
  useEffect(() => {
    const saved = loadState();
    if (saved) {
      setEntries(saved.entries);
      setView(saved.view ?? "grid");
      setDark(saved.dark ?? false);
      setDemo(saved.demo ?? true);
      setHistory(saved.history ?? []);
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready && !saveState({ entries, view, dark, demo, history }))
      toast.error("Não foi possível salvar. Verifique o espaço disponível no navegador.");
  }, [entries, view, dark, demo, history, ready]);
  // The theme chosen before is already on the page when it opens; it is only changed once the saved choice is known.
  useEffect(() => {
    if (!ready) return;
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.removeAttribute("data-restoring");
  }, [dark, ready]);
  // A search is remembered once the person stops typing.
  useEffect(() => {
    if (!query.trim()) return;
    const t = setTimeout(
      () =>
        setHistory((prev) =>
          [query.trim(), ...prev.filter((q) => q !== query.trim())].slice(0, HISTORY_SIZE),
        ),
      HISTORY_DELAY_MS,
    );
    return () => clearTimeout(t);
  }, [query]);

  function closeSheet() {
    setSheet(null);
  }
  function finish() {
    setSheet(null);
    setSelected([]);
  }
  function goToFiles(patch: SearchState = {}) {
    updateSearch({ tab: "files", q: "", type: "", ...patch });
  }
  function openSheet(type: SheetType, ids: string[] = []) {
    setSheet({ type, ids });
    setName(type === "rename" ? (entries.find((e) => e.id === ids[0])?.name ?? "") : "");
    setError("");
  }
  function changeTab(id: Tab) {
    updateSearch({ tab: id, folder: ROOT, q: "", type: "" });
    setSelected([]);
  }
  function openFolder(id: string) {
    goToFiles({ folder: id });
  }
  function toggleSelected(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  function favorite(ids: string[]) {
    const old = entries.filter((e) => ids.includes(e.id));
    const enable = old.some((e) => !e.favorite);
    setEntries((prev) => prev.map((e) => (ids.includes(e.id) ? { ...e, favorite: enable } : e)));
    finish();
    toast.success(enable ? "Adicionado aos favoritos" : "Removido dos favoritos", {
      action: {
        label: "Desfazer",
        onClick: () => setEntries((prev) => restoreField(prev, old, "favorite")),
      },
    });
  }
  function trash(ids: string[], value: boolean) {
    const affected = descendants(entries, ids);
    const old = entries.filter((e) => affected.has(e.id));
    setEntries((prev) => trashEntries(prev, ids, value));
    finish();
    toast.success(value ? "Movido para a lixeira" : "Arquivos restaurados", {
      action: {
        label: "Desfazer",
        onClick: () => setEntries((prev) => restoreField(prev, old, "trashed")),
      },
    });
  }
  function emptyTrash() {
    const ids = entries.filter((e) => e.trashed).map((e) => e.id);
    setEntries((prev) => prev.filter((e) => !e.trashed));
    for (const id of ids) void deleteBlob(id).catch(() => {});
    closeSheet();
    toast.success("Lixeira esvaziada");
  }

  const gestures = useEntryGestures({
    swipe: view === "list",
    onHold: (e) => setSelected((prev) => (prev.includes(e.id) ? prev : [...prev, e.id])),
    onSwipe: (e, direction) => (direction === "right" ? favorite([e.id]) : trash([e.id], true)),
  });

  function enter(e: Entry) {
    if (gestures.consumeHold()) return;
    if (selected.length) {
      toggleSelected(e.id);
      return;
    }
    if (e.trashed) {
      openSheet("menu", [e.id]);
      return;
    }
    if (e.kind === "folder") {
      openFolder(e.id);
    } else {
      setEntries((prev) => prev.map((x) => (x.id === e.id ? { ...x, opened: Date.now() } : x)));
      setPreview(e);
    }
  }
  // What an item's card calls, as functions that stay the same from one drawing to the next: a card is drawn again
  // only when the item itself changes, however many items the folder holds.
  const latest = useRef({ enter, gestures, openSheet, toggleSelected });
  latest.current = { enter, gestures, openSheet, toggleSelected };
  const cardActions = useMemo(
    () => ({
      enter: (e: Entry) => latest.current.enter(e),
      toggleSelected: (id: string) => latest.current.toggleSelected(id),
      openMenu: (e: Entry) => {
        latest.current.gestures.cancel();
        latest.current.openSheet("menu", [e.id]);
      },
      pointerDown: (ev: PointerEvent, e: Entry) => latest.current.gestures.pointerDown(ev, e),
      pointerMove: (ev: PointerEvent) => latest.current.gestures.pointerMove(ev),
      pointerUp: (ev: PointerEvent, e: Entry) => latest.current.gestures.pointerUp(ev, e),
      cancel: () => latest.current.gestures.cancel(),
    }),
    [],
  );
  /** Creates the folder or saves the new name typed in the bottom panel. */
  function submitName(event: FormEvent) {
    event.preventDefault();
    const value = name.trim();
    const renaming = sheet?.type === "rename";
    const parent = renaming ? (activeEntry?.parent ?? folder) : folder;
    const problem = nameProblem(entries, value, parent, activeEntry?.id);
    if (problem) {
      setError(problem);
      return;
    }
    if (renaming)
      setEntries((prev) =>
        prev.map((e) =>
          e.id === activeEntry?.id ? { ...e, name: value, modified: Date.now() } : e,
        ),
      );
    else
      setEntries((prev) => [
        ...prev,
        createEntry({
          id: crypto.randomUUID(),
          name: value,
          kind: "folder",
          parent,
          modified: Date.now(),
        }),
      ]);
    closeSheet();
    toast.success(renaming ? "Nome atualizado" : "Pasta criada");
  }
  async function copyItems(ids: string[], destination: string) {
    if (!validDestination(entries, ids, destination)) {
      setError("Escolha uma pasta fora dos itens selecionados.");
      return;
    }
    setBusy(true);
    try {
      const plan = planCopies(entries, ids, destination, () => crypto.randomUUID(), Date.now());
      for (const { source, copy } of plan)
        if (!source.demo && source.kind !== "folder") await putBlob(copy.id, await blobFor(source));
      setEntries((prev) => [...prev, ...plan.map((item) => item.copy)]);
      finish();
      toast.success("Cópia criada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível copiar.");
    } finally {
      setBusy(false);
    }
  }
  /** Moves or copies the items of the open panel into the chosen folder. */
  async function chooseDestination(destination: string) {
    const ids = sheet?.ids ?? [];
    if (!validDestination(entries, ids, destination)) {
      setError("Não é possível mover uma pasta para dentro dela mesma.");
      return;
    }
    if (sheet?.type === "copy") {
      await copyItems(ids, destination);
      return;
    }
    if (moveConflict(entries, ids, destination)) {
      setError("Já existe um item com esse nome no destino.");
      return;
    }
    setEntries((prev) => prev.map((e) => (ids.includes(e.id) ? { ...e, parent: destination } : e)));
    finish();
    toast.success("Itens movidos");
  }
  async function importFiles(fileList: FileList | File[]) {
    setBusy(true);
    closeSheet();
    try {
      const created = await importFileList(fileList, folder);
      setEntries((prev) => [...prev, ...created]);
      goToFiles();
      toast.success(
        `${created.length} arquivo${created.length === 1 ? " importado" : "s importados"}`,
      );
    } catch {
      toast.error("Falha ao importar. Verifique o espaço disponível no navegador.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
      if (camera.current) camera.current.value = "";
    }
  }
  async function openLocalFolder() {
    const pick = directoryPicker();
    if (!pick) {
      input.current?.click();
      toast.info("Este navegador permite selecionar arquivos, mas não abrir uma pasta inteira.");
      return;
    }
    try {
      const handle = await pick();
      setBusy(true);
      const created = await importDirectory(handle, folder);
      setEntries((prev) => [...prev, ...created]);
      goToFiles();
      toast.success("Pasta importada. Os originais permanecem intactos.");
    } catch (e) {
      if (!isAbort(e)) toast.error("Não foi possível abrir a pasta. Tente importar os arquivos.");
    } finally {
      setBusy(false);
    }
  }
  /** Downloads the files, or hands them to the device's share panel when asked and available. */
  async function deliver(ids: string[], sharing = false) {
    try {
      const items = entries.filter((e) => ids.includes(e.id) && e.kind !== "folder");
      if (!items.length) {
        toast.info("Selecione arquivos para baixar ou compartilhar.");
        return;
      }
      const data = await Promise.all(
        items.map(async (e) => new File([await blobFor(e)], e.name, { type: e.mime })),
      );
      if (sharing && navigator.canShare?.({ files: data })) {
        await navigator.share({ files: data, title: "Arquivos do Folio" });
      } else {
        for (const f of data) downloadBlob(f, f.name);
        if (sharing) toast.info("Compartilhamento indisponível. Os arquivos foram baixados.");
      }
      closeSheet();
    } catch (e) {
      if (!isAbort(e)) toast.error(e instanceof Error ? e.message : "Não foi possível baixar.");
    }
  }
  function toggleDemo() {
    if (!demo) {
      setEntries((prev) => [...prev.filter((e) => !e.demo), ...makeDemo()]);
      setDemo(true);
      toast.success("Modo Demo ativado");
    } else {
      setEntries((prev) => prev.filter((e) => !e.demo));
      setDemo(false);
      toast.info("Modo Demo desativado. Importe seus arquivos para começar.");
    }
    setSelected([]);
    goToFiles({ folder: ROOT });
  }

  return {
    entries,
    ready,
    view,
    dark,
    demo,
    history,
    selected,
    sheet,
    name,
    error,
    busy,
    preview,
    mobileSearch,
    dragging,
    input,
    camera,
    tab,
    folder,
    query,
    filter,
    sort,
    activeFolder,
    activeEntry,
    all,
    folders,
    files,
    isHome: tab === "files" && folder === ROOT && !query && !filter,
    counts,
    fileCount: counts.files,
    total: counts.size,
    crumbs,
    cardActions,
    updateSearch,
    setView,
    setDark,
    setSelected,
    setName,
    setPreview,
    setMobileSearch,
    setDragging,
    openSheet,
    closeSheet,
    changeTab,
    openFolder,
    toggleSelected,
    enter,
    favorite,
    trash,
    emptyTrash,
    submitName,
    copyItems,
    chooseDestination,
    importFiles,
    openLocalFolder,
    deliver,
    toggleDemo,
  };
}
export type FileManagerState = ReturnType<typeof useFileManager>;
