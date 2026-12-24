import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent } from "react";
import {
  Folder,
  FolderOpen,
  Files,
  Clock3,
  Star,
  Trash2,
  Search,
  LayoutGrid,
  List,
  Plus,
  ChevronRight,
  ChevronDown,
  ArrowUpDown,
  MoreHorizontal,
  X,
  Upload,
  FolderPlus,
  Image as ImageIcon,
  FileText,
  Music2,
  Film,
  FileArchive,
  ArrowUpRight,
  HardDrive,
  ShieldCheck,
  Moon,
  Sun,
  Check,
  Copy,
  Move,
  Download,
  Share2,
  Pencil,
  Info,
  RotateCcw,
  CheckSquare,
  Camera,
  ArrowLeft,
  Sparkles,
  Leaf,
  File,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast, Toaster } from "sonner";
import { Drawer, DrawerContent, DrawerTitle, DrawerDescription } from "@/components/ui/drawer";
import {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  bytes,
  descendants,
  demoImage,
  kindOf,
  makeDemo,
  trashEntries,
  validDestination,
  visibleEntries,
  type Entry,
  type Kind,
} from "./model";
import { deleteBlob, downloadBlob, getBlob, loadState, putBlob, saveState } from "./storage";

type SearchState = {
  tab?: string | undefined;
  folder?: string | undefined;
  q?: string | undefined;
  type?: string | undefined;
  sort?: string | undefined;
};
type Sheet = {
  type: "add" | "new" | "rename" | "menu" | "sort" | "move" | "copy" | "details" | "help" | "empty";
  ids: string[];
};
const categories: { kind: Kind; name: string; icon: LucideIcon }[] = [
  { kind: "image", name: "Imagens", icon: ImageIcon },
  { kind: "doc", name: "Documentos", icon: FileText },
  { kind: "pdf", name: "PDFs", icon: FileText },
  { kind: "audio", name: "Áudio", icon: Music2 },
  { kind: "video", name: "Vídeos", icon: Film },
  { kind: "archive", name: "Compactados", icon: FileArchive },
];
const tabs = [
  { id: "files", name: "Arquivos", icon: Files },
  { id: "recent", name: "Recentes", icon: Clock3 },
  { id: "favorites", name: "Favoritos", icon: Star },
  { id: "trash", name: "Lixeira", icon: Trash2 },
];
const icons: Record<Kind, LucideIcon> = {
  folder: Folder,
  image: ImageIcon,
  doc: FileText,
  pdf: FileText,
  audio: Music2,
  video: Film,
  archive: FileArchive,
};
const labels: Record<Kind, string> = {
  folder: "Pasta",
  image: "Imagem",
  doc: "Documento",
  pdf: "PDF",
  audio: "Áudio",
  video: "Vídeo",
  archive: "Compactado",
};
const date = (value: number) =>
  new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" }).format(
    value,
  );
async function blobFor(e: Entry): Promise<Blob> {
  if (e.demo)
    return new Blob(
      [e.kind === "image" ? demoImage(e) : (e.content ?? "Arquivo de demonstração")],
      { type: e.mime || "text/plain" },
    );
  const blob = await getBlob(e.id);
  if (!blob)
    throw new Error("O conteúdo não está disponível neste navegador. Importe o arquivo novamente.");
  return blob;
}

export default function FileManager({
  search,
  updateSearch,
}: {
  search: SearchState;
  updateSearch: (patch: SearchState) => void;
}) {
  const [entries, setEntries] = useState<Entry[]>(makeDemo);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState("grid");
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
  const longpress = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointer = useRef({ x: 0, y: 0, held: false });
  const tab = tabs.some((t) => t.id === search.tab) ? (search.tab ?? "files") : "files";
  const folder = search.folder ?? "root";
  const query = search.q ?? "";
  const filter = search.type ?? "";
  const sort = search.sort ?? "name";
  const activeFolder = entries.find((e) => e.id === folder && !e.trashed);
  const all = visibleEntries(entries, tab, folder, query, filter, sort);
  const folders = all.filter((e) => e.kind === "folder");
  const files = all.filter((e) => e.kind !== "folder");
  const isHome = tab === "files" && folder === "root" && !query && !filter;
  const activeEntry = entries.find((e) => e.id === sheet?.ids[0]);
  const total = entries
    .filter((e) => e.kind !== "folder" && !e.trashed)
    .reduce((s, e) => s + e.size, 0);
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
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  useEffect(() => {
    if (!query.trim()) return;
    const t = setTimeout(
      () =>
        setHistory((prev) => [query.trim(), ...prev.filter((q) => q !== query.trim())].slice(0, 6)),
      800,
    );
    return () => clearTimeout(t);
  }, [query]);
  useEffect(
    () => () => {
      if (longpress.current) clearTimeout(longpress.current);
    },
    [],
  );
  function openSheet(type: Sheet["type"], ids: string[] = []) {
    setSheet({ type, ids });
    setName(type === "rename" ? (entries.find((e) => e.id === ids[0])?.name ?? "") : "");
    setError("");
  }
  function changeTab(id: string) {
    updateSearch({ tab: id, folder: "root", q: "", type: "" });
    setSelected([]);
  }
  function toggleSelected(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }
  function enter(e: Entry) {
    if (pointer.current.held) {
      pointer.current.held = false;
      return;
    }
    if (selected.length) {
      toggleSelected(e.id);
      return;
    }
    if (e.trashed) {
      openSheet("menu", [e.id]);
      return;
    }
    if (e.kind === "folder") {
      updateSearch({ folder: e.id, tab: "files", q: "", type: "" });
    } else {
      setEntries((prev) => prev.map((x) => (x.id === e.id ? { ...x, opened: Date.now() } : x)));
      setPreview(e);
    }
  }
  function pointerDown(event: PointerEvent, e: Entry) {
    if (event.button !== 0) return;
    pointer.current = { x: event.clientX, y: event.clientY, held: false };
    longpress.current = setTimeout(() => {
      pointer.current.held = true;
      setSelected((prev) => (prev.includes(e.id) ? prev : [...prev, e.id]));
    }, 500);
  }
  function pointerMove(event: PointerEvent) {
    if (
      Math.abs(event.clientX - pointer.current.x) > 10 ||
      Math.abs(event.clientY - pointer.current.y) > 10
    ) {
      if (longpress.current) clearTimeout(longpress.current);
    }
  }
  function pointerUp(event: PointerEvent, e: Entry) {
    if (longpress.current) clearTimeout(longpress.current);
    const dx = event.clientX - pointer.current.x;
    const dy = event.clientY - pointer.current.y;
    if (view === "list" && Math.abs(dx) > 85 && Math.abs(dy) < 35 && !e.trashed) {
      pointer.current.held = true;
      if (dx > 0) favorite([e.id]);
      else trash([e.id], true);
    }
  }
  function favorite(ids: string[]) {
    const old = entries.filter((e) => ids.includes(e.id));
    const enable = old.some((e) => !e.favorite);
    setEntries((prev) => prev.map((e) => (ids.includes(e.id) ? { ...e, favorite: enable } : e)));
    setSheet(null);
    setSelected([]);
    toast.success(enable ? "Adicionado aos favoritos" : "Removido dos favoritos", {
      action: {
        label: "Desfazer",
        onClick: () =>
          setEntries((prev) =>
            prev.map((e) => {
              const o = old.find((x) => x.id === e.id);
              return o ? { ...e, favorite: o.favorite } : e;
            }),
          ),
      },
    });
  }
  function trash(ids: string[], value: boolean) {
    const affected = descendants(entries, ids);
    const old = entries.filter((e) => affected.has(e.id));
    setEntries((prev) => trashEntries(prev, ids, value));
    setSheet(null);
    setSelected([]);
    toast.success(value ? "Movido para a lixeira" : "Arquivos restaurados", {
      action: {
        label: "Desfazer",
        onClick: () =>
          setEntries((prev) =>
            prev.map((e) => {
              const o = old.find((x) => x.id === e.id);
              return o ? { ...e, trashed: o.trashed } : e;
            }),
          ),
      },
    });
  }
  function submitName(event: React.FormEvent) {
    event.preventDefault();
    const value = name.trim();
    if (!value || /[\\/]/.test(value)) {
      setError("Informe um nome válido, sem barras.");
      return;
    }
    const parent = sheet?.type === "rename" ? (activeEntry?.parent ?? folder) : folder;
    if (
      entries.some(
        (e) => e.parent === parent && !e.trashed && e.name === value && e.id !== activeEntry?.id,
      )
    ) {
      setError("Já existe um item com este nome.");
      return;
    }
    if (sheet?.type === "rename")
      setEntries((prev) =>
        prev.map((e) =>
          e.id === activeEntry?.id ? { ...e, name: value, modified: Date.now() } : e,
        ),
      );
    else
      setEntries((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          name: value,
          kind: "folder",
          parent,
          size: 0,
          modified: Date.now(),
          favorite: false,
          trashed: false,
          opened: 0,
          mime: "",
        },
      ]);
    setSheet(null);
    toast.success(sheet?.type === "rename" ? "Nome atualizado" : "Pasta criada");
  }
  async function copyItems(ids: string[], destination: string) {
    if (!validDestination(entries, ids, destination)) {
      setError("Escolha uma pasta fora dos itens selecionados.");
      return;
    }
    setBusy(true);
    try {
      const children = descendants(entries, ids);
      const source = entries.filter((e) => children.has(e.id));
      const map = new Map(source.map((e) => [e.id, crypto.randomUUID()]));
      const created: Entry[] = [];
      for (const e of source) {
        const id = map.get(e.id)!;
        const parent = ids.includes(e.id) ? destination : (map.get(e.parent) ?? destination);
        let copyName = e.name;
        if (
          entries.some((x) => x.parent === parent && x.name === copyName && !x.trashed) ||
          created.some((x) => x.parent === parent && x.name === copyName)
        ) {
          const dot = e.kind === "folder" ? -1 : e.name.lastIndexOf(".");
          const base = dot > 0 ? e.name.slice(0, dot) : e.name;
          const ext = dot > 0 ? e.name.slice(dot) : "";
          copyName = `${base} (cópia)${ext}`;
          let n = 2;
          while (
            entries.some((x) => x.parent === parent && x.name === copyName) ||
            created.some((x) => x.parent === parent && x.name === copyName)
          ) {
            copyName = `${base} (cópia ${n++})${ext}`;
          }
        }
        if (!e.demo && e.kind !== "folder") await putBlob(id, await blobFor(e));
        created.push({ ...e, id, parent, name: copyName, modified: Date.now(), opened: 0 });
      }
      setEntries((prev) => [...prev, ...created]);
      setSheet(null);
      setSelected([]);
      toast.success("Cópia criada");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível copiar.");
    } finally {
      setBusy(false);
    }
  }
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
    if (
      entries.some(
        (e) =>
          ids.includes(e.id) &&
          entries.some(
            (x) =>
              !ids.includes(x.id) && !x.trashed && x.parent === destination && x.name === e.name,
          ),
      )
    ) {
      setError("Já existe um item com esse nome no destino.");
      return;
    }
    setEntries((prev) => prev.map((e) => (ids.includes(e.id) ? { ...e, parent: destination } : e)));
    setSheet(null);
    setSelected([]);
    toast.success("Itens movidos");
  }
  async function importFiles(fileList: FileList | File[]) {
    setBusy(true);
    setSheet(null);
    try {
      const created: Entry[] = [];
      for (const file of Array.from(fileList)) {
        const id = crypto.randomUUID();
        await putBlob(id, file);
        created.push({
          id,
          name: file.name,
          kind: kindOf(file.name, file.type),
          parent: folder,
          size: file.size,
          modified: file.lastModified || Date.now(),
          favorite: false,
          trashed: false,
          opened: 0,
          mime: file.type,
        });
      }
      setEntries((prev) => [...prev, ...created]);
      updateSearch({ tab: "files", q: "", type: "" });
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
    const api = window as unknown as { showDirectoryPicker?: () => Promise<DirectoryHandle> };
    if (!api.showDirectoryPicker) {
      input.current?.click();
      toast.info("Este navegador permite selecionar arquivos, mas não abrir uma pasta inteira.");
      return;
    }
    try {
      const handle = await api.showDirectoryPicker();
      setBusy(true);
      const created: Entry[] = [];
      async function walk(dir: DirectoryHandle, parent: string) {
        const id = crypto.randomUUID();
        created.push({
          id,
          name: dir.name,
          kind: "folder",
          parent,
          size: 0,
          modified: Date.now(),
          favorite: false,
          trashed: false,
          opened: 0,
          mime: "",
        });
        for await (const child of dir.values()) {
          if (child.kind === "directory") await walk(child as DirectoryHandle, id);
          else {
            const file = await (child as LocalFileHandle).getFile();
            const fileId = crypto.randomUUID();
            await putBlob(fileId, file);
            created.push({
              id: fileId,
              name: file.name,
              kind: kindOf(file.name, file.type),
              parent: id,
              size: file.size,
              modified: file.lastModified,
              favorite: false,
              trashed: false,
              opened: 0,
              mime: file.type,
            });
          }
        }
      }
      await walk(handle, folder);
      setEntries((prev) => [...prev, ...created]);
      updateSearch({ tab: "files", q: "", type: "" });
      toast.success("Pasta importada. Os originais permanecem intactos.");
    } catch (e) {
      if ((e as DOMException).name !== "AbortError")
        toast.error("Não foi possível abrir a pasta. Tente importar os arquivos.");
    } finally {
      setBusy(false);
    }
  }
  async function deliver(ids: string[], sharing = false) {
    try {
      const items = entries.filter((e) => ids.includes(e.id) && e.kind !== "folder");
      if (!items.length) {
        toast.info("Selecione arquivos para baixar ou compartilhar.");
        return;
      }
      const data = await Promise.all(
        items.map(async (e) => new globalThis.File([await blobFor(e)], e.name, { type: e.mime })),
      );
      if (sharing && navigator.canShare?.({ files: data })) {
        await navigator.share({ files: data, title: "Arquivos do Folio" });
      } else {
        for (const f of data) downloadBlob(f, f.name);
        if (sharing) toast.info("Compartilhamento indisponível. Os arquivos foram baixados.");
      }
      setSheet(null);
    } catch (e) {
      if ((e as DOMException).name !== "AbortError")
        toast.error(e instanceof Error ? e.message : "Não foi possível baixar.");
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
    updateSearch({ tab: "files", folder: "root", q: "", type: "" });
  }
  const crumbs: Entry[] = [];
  let current = activeFolder;
  const seen = new Set<string>();
  while (current && !seen.has(current.id)) {
    crumbs.unshift(current);
    seen.add(current.id);
    current = entries.find((e) => e.id === current?.parent);
  }
  function renderItem(e: Entry) {
    const Icon = icons[e.kind];
    const checked = selected.includes(e.id);
    const count = entries.filter((x) => x.parent === e.id && !x.trashed).length;
    return (
      <article
        key={e.id}
        className={`entry ${e.kind === "folder" ? "folder-entry" : "file-entry"} ${checked ? "selected" : ""}`}
        data-testid={`entry-${e.id}`}
      >
        <button
          className="entry-open"
          aria-label={`Abrir ${e.name}`}
          onClick={() => enter(e)}
          onPointerDown={(ev) => pointerDown(ev, e)}
          onPointerMove={pointerMove}
          onPointerUp={(ev) => pointerUp(ev, e)}
          onPointerCancel={() => {
            if (longpress.current) clearTimeout(longpress.current);
          }}
          onContextMenu={(ev) => {
            ev.preventDefault();
            if (longpress.current) clearTimeout(longpress.current);
            openSheet("menu", [e.id]);
          }}
        >
          {e.kind === "folder" ? (
            <span className="folder-art">
              <Folder size={45} strokeWidth={1.4} fill="currentColor" />
            </span>
          ) : (
            <span className={`file-art art-${e.kind}`}>
              {e.kind === "image" && e.demo ? (
                <img
                  src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(demoImage(e))}`}
                  alt=""
                />
              ) : e.kind === "doc" ? (
                <span className="paper-art">
                  <span className="paper-heading">{e.name.replace(/\.[^.]+$/, "")}</span>
                  <span />
                  <span />
                  <span />
                  <span className="short-line" />
                  <span />
                  <span />
                </span>
              ) : (
                <Icon size={46} strokeWidth={1.25} />
              )}
              {e.kind !== "image" && (
                <span className="extension">{e.name.split(".").pop()?.toUpperCase()}</span>
              )}
            </span>
          )}
          <span className="entry-caption">
            <strong>{e.name}</strong>
            <span>
              {e.kind === "folder"
                ? `${count} ${count === 1 ? "item" : "itens"}`
                : `${bytes(e.size)} · ${date(e.modified)}`}
            </span>
          </span>
        </button>
        <div className="entry-tools">
          {selected.length > 0 ? (
            <button
              className="icon-button check-button"
              aria-label={`Selecionar ${e.name}`}
              aria-pressed={checked}
              onClick={() => toggleSelected(e.id)}
            >
              {checked ? <CheckSquare size={19} /> : <span className="empty-checkbox" />}
            </button>
          ) : e.favorite ? (
            <Star size={14} className="favorite-mark" fill="currentColor" />
          ) : null}
          <button
            className="icon-button more-button"
            aria-label={`Opções de ${e.name}`}
            onClick={() => openSheet("menu", [e.id])}
          >
            <MoreHorizontal size={20} />
          </button>
        </div>
      </article>
    );
  }
  return (
    <div className={`file-app ${dark ? "dark" : ""}`}>
      <aside className="sidebar">
        <button className="brand" onClick={() => changeTab("files")} aria-label="Folio — início">
          <span className="brand-mark">
            <FolderOpen size={23} strokeWidth={1.8} />
          </span>
          <span>
            folio<span className="brand-dot">.</span>
          </span>
        </button>
        <div className="workspace-label">SEU ESPAÇO</div>
        <nav aria-label="Navegação principal">
          {tabs.map((t) => (
            <button
              key={t.id}
              aria-label={t.name}
              onClick={() => changeTab(t.id)}
              className={`nav-item ${tab === t.id ? "active" : ""}`}
            >
              <t.icon size={20} />
              <span>{t.name}</span>
              {t.id === "favorites" && (
                <span className="nav-count">
                  {entries.filter((e) => e.favorite && !e.trashed).length}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-divider" />
        <div className="workspace-label">NESTE DISPOSITIVO</div>
        <button
          className="nav-item local-link"
          onClick={() => void openLocalFolder()}
          disabled={busy}
        >
          <HardDrive size={19} />
          <span>Arquivos locais</span>
          <ArrowUpRight size={15} />
        </button>
        <button className={`demo-button ${demo ? "enabled" : ""}`} onClick={toggleDemo}>
          <Sparkles size={18} />
          <span>Modo Demo</span>
          <span className="demo-switch">
            <span />
          </span>
        </button>
        <div className="sidebar-bottom">
          <div className="privacy-card">
            <span className="privacy-icon">
              <ShieldCheck size={23} />
            </span>
            <strong>Seus arquivos. Só seus.</strong>
            <p>
              Tudo fica no seu dispositivo.
              <br />
              Sem contas, sem nuvem.
            </p>
            <button onClick={() => openSheet("help")}>
              Saiba mais <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="sidebar-footer">
            <span>
              <span className="status-dot" /> Espaço pessoal
            </span>
            <button
              className="icon-button"
              aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumb">
            <button onClick={() => changeTab("files")}>
              <HardDrive size={16} />
              <span>Meu espaço</span>
            </button>
            <ChevronRight size={14} />
            {crumbs.length ? (
              crumbs.map((e) => (
                <span key={e.id}>
                  <button
                    onClick={() => updateSearch({ folder: e.id, tab: "files", q: "", type: "" })}
                  >
                    {e.name}
                  </button>
                  <ChevronRight size={14} />
                </span>
              ))
            ) : (
              <strong>{tabs.find((t) => t.id === tab)?.name}</strong>
            )}
          </div>
          <div className="topbar-right">
            <span className="local-badge">
              <span className="status-dot" /> 100% local
            </span>
            <button
              className="icon-button mobile-only"
              aria-label="Buscar arquivos"
              onClick={() => setMobileSearch(!mobileSearch)}
            >
              <Search size={20} />
            </button>
            <button
              className="icon-button mobile-only"
              aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button
              className="help-button"
              onClick={() => openSheet("help")}
              aria-label="Sobre seu espaço pessoal"
            >
              <Leaf size={18} />
            </button>
          </div>
        </header>
        <main
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files.length) void importFiles(e.dataTransfer.files);
          }}
        >
          <section className="page-heading">
            <div>
              <div className="eyebrow">UM LUGAR PARA TUDO</div>
              <h1>
                {activeFolder && tab === "files"
                  ? activeFolder.name
                  : tab === "recent"
                    ? "Tudo que você abriu."
                    : tab === "favorites"
                      ? "Sempre por perto."
                      : tab === "trash"
                        ? "Uma segunda chance."
                        : "Seus arquivos, em ordem."}
              </h1>
              <p>
                {tab === "trash"
                  ? "Restaure o que precisar. Seus arquivos continuam aqui."
                  : tab === "favorites"
                    ? "Os arquivos que importam, a um toque de distância."
                    : tab === "recent"
                      ? "Retome de onde parou, sem procurar."
                      : "Menos bagunça. Mais espaço para o que importa."}
              </p>
            </div>
            <button
              className="primary-button open-folder"
              aria-label="Abrir pasta"
              disabled={busy}
              onClick={() => void openLocalFolder()}
            >
              <FolderOpen size={18} />
              <span>{busy ? "Importando…" : "Abrir pasta"}</span>
            </button>
          </section>
          {isHome && (
            <div className="space-card">
              <span className="space-card-icon">
                <HardDrive size={23} />
              </span>
              <div className="space-text">
                <strong>Um espaço que é seu</strong>
                <p>
                  {entries.filter((e) => e.kind !== "folder" && !e.trashed).length} arquivos ·{" "}
                  {bytes(total)} {demo ? "na demonstração" : "organizados localmente"}
                </p>
              </div>
              <div className="space-meter">
                <div className="meter-track">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>
                <span>Organizado, do seu jeito</span>
              </div>
              <button
                onClick={() => openSheet("help")}
                className="icon-button"
                aria-label="Informações sobre armazenamento"
              >
                <Info size={18} />
              </button>
            </div>
          )}
          <div className={`search-row ${mobileSearch ? "expanded" : ""}`}>
            <label className="search-box">
              <Search size={19} />
              <input
                aria-label="Buscar nos arquivos"
                placeholder="Buscar nos seus arquivos…"
                value={query}
                onChange={(e) => updateSearch({ q: e.target.value })}
              />
              {query ? (
                <button
                  className="icon-button"
                  aria-label="Limpar busca"
                  onClick={() => updateSearch({ q: "" })}
                >
                  <X size={17} />
                </button>
              ) : (
                <kbd>/</kbd>
              )}
            </label>
            <button
              className="outline-button sort-button"
              aria-label="Ordenar"
              onClick={() => openSheet("sort")}
            >
              <ArrowUpDown size={17} />
              <span>Ordenar</span>
              <ChevronDown size={14} />
            </button>
            <div className="view-switch" aria-label="Visualização">
              <button
                className={view === "grid" ? "active" : ""}
                aria-label="Visualização em grade"
                aria-pressed={view === "grid"}
                onClick={() => setView("grid")}
              >
                <LayoutGrid size={18} />
              </button>
              <button
                className={view === "list" ? "active" : ""}
                aria-label="Visualização em lista"
                aria-pressed={view === "list"}
                onClick={() => setView("list")}
              >
                <List size={19} />
              </button>
            </div>
          </div>
          {query && history.filter((h) => h !== query).length > 0 && (
            <div className="search-history">
              <span>Buscas recentes</span>
              {history
                .filter((h) => h !== query)
                .slice(0, 3)
                .map((h) => (
                  <button key={h} onClick={() => updateSearch({ q: h })}>
                    {h}
                  </button>
                ))}
            </div>
          )}
          {tab !== "trash" && (
            <section className="categories" aria-label="Filtrar por tipo">
              {categories.map((c) => (
                <button
                  key={c.kind}
                  className={`category ${filter === c.kind ? "active" : ""}`}
                  onClick={() => updateSearch({ type: filter === c.kind ? "" : c.kind })}
                >
                  <span className={`category-icon tone-${c.kind}`}>
                    <c.icon size={21} strokeWidth={1.7} />
                  </span>
                  <span className="category-label">
                    <strong>{c.name}</strong>
                    <span>
                      {entries.filter((e) => e.kind === c.kind && !e.trashed).length} arquivos
                    </span>
                  </span>
                  {filter === c.kind && <Check size={15} />}
                </button>
              ))}
            </section>
          )}
          {(query || filter) && (
            <div className="results-label">
              <span>
                {all.length} resultado{all.length === 1 ? "" : "s"} {query && <>para “{query}”</>}
              </span>
              <button onClick={() => updateSearch({ q: "", type: "" })}>
                Limpar filtros <X size={14} />
              </button>
            </div>
          )}
          <div className={`entries-area ${view}`}>
            {folders.length > 0 && (
              <section className="file-section">
                <div className="section-heading">
                  <h2>
                    Pastas <span>{folders.length}</span>
                  </h2>
                  <button onClick={() => openSheet("new")}>
                    <Plus size={15} /> Nova pasta
                  </button>
                </div>
                <div className="folder-grid">{folders.map(renderItem)}</div>
              </section>
            )}
            {files.length > 0 && (
              <section className="file-section">
                <div className="section-heading">
                  <h2>
                    {tab === "trash"
                      ? "Na lixeira"
                      : tab === "recent"
                        ? "Arquivos recentes"
                        : tab === "favorites"
                          ? "Seus favoritos"
                          : query || filter
                            ? "Arquivos encontrados"
                            : "Arquivos"}{" "}
                    <span>{files.length}</span>
                  </h2>
                  {tab === "trash" ? (
                    <button className="danger-text" onClick={() => openSheet("empty")}>
                      Esvaziar lixeira
                    </button>
                  ) : (
                    <button
                      onClick={() => {
                        setSelected(selected.length ? [] : all.map((e) => e.id));
                      }}
                    >
                      <CheckSquare size={15} />
                      {selected.length ? "Cancelar seleção" : "Selecionar"}
                    </button>
                  )}
                </div>
                {view === "list" && (
                  <div className="list-heading">
                    <span>Nome</span>
                    <span>Tamanho</span>
                    <span>Modificado</span>
                    <span />
                  </div>
                )}
                <div className="file-grid">{files.map(renderItem)}</div>
              </section>
            )}
            {!all.length && (
              <section className="empty-state">
                <span>
                  <FolderOpen size={40} strokeWidth={1.25} />
                </span>
                <h2>
                  {query || filter
                    ? "Nenhum arquivo encontrado"
                    : tab === "trash"
                      ? "Tudo em seu lugar"
                      : tab === "favorites"
                        ? "Guarde o que importa"
                        : tab === "recent"
                          ? "Seu próximo arquivo começa aqui"
                          : "Um espaço cheio de possibilidades"}
                </h2>
                <p>
                  {query || filter
                    ? "Experimente outro nome ou limpe os filtros."
                    : tab === "trash"
                      ? "Sua lixeira está vazia."
                      : tab === "favorites"
                        ? "Toque nas opções de um arquivo para favoritar."
                        : tab === "recent"
                          ? "Abra um arquivo para encontrá-lo aqui."
                          : "Importe arquivos ou crie uma pasta para começar."}
                </p>
                {tab === "files" && !query && !filter && (
                  <button className="primary-button" onClick={() => input.current?.click()}>
                    <Upload size={17} /> Importar arquivos
                  </button>
                )}
              </section>
            )}
          </div>
          <footer className="content-footer">
            <ShieldCheck size={14} />
            <span>Feito para organizar. Projetado para respeitar sua privacidade.</span>
            <span className="demo-foot">
              {demo ? "Você está no Modo Demo" : "Tudo salvo neste navegador"}
            </span>
          </footer>
          {dragging && (
            <div className="drop-zone">
              <Upload size={36} />
              <strong>Solte os arquivos aqui</strong>
              <span>Seus originais permanecem intactos.</span>
            </div>
          )}
        </main>
      </div>
      <button className="fab" aria-label="Adicionar" onClick={() => openSheet("add")}>
        <Plus size={25} />
        <span>Adicionar</span>
      </button>
      <nav className="bottom-nav" aria-label="Navegação móvel">
        {tabs.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? "active" : ""}
            onClick={() => changeTab(t.id)}
          >
            <t.icon size={21} />
            <span>{t.name}</span>
          </button>
        ))}
      </nav>
      {selected.length > 0 && (
        <div className="selection-bar">
          <button
            className="icon-button"
            aria-label="Cancelar seleção"
            onClick={() => setSelected([])}
          >
            <X size={19} />
          </button>
          <strong>
            {selected.length}
            <span> selecionados</span>
          </strong>
          {tab === "trash" ? (
            <button onClick={() => trash(selected, false)}>
              <RotateCcw size={20} />
              <span>Restaurar</span>
            </button>
          ) : (
            <>
              <button onClick={() => openSheet("move", selected)}>
                <Move size={20} />
                <span>Mover</span>
              </button>
              <button onClick={() => openSheet("copy", selected)}>
                <Copy size={20} />
                <span>Copiar</span>
              </button>
              <button onClick={() => favorite(selected)}>
                <Star size={20} />
                <span>Favoritar</span>
              </button>
              <button onClick={() => void deliver(selected, true)}>
                <Share2 size={20} />
                <span>Compartilhar</span>
              </button>
              <button onClick={() => trash(selected, true)}>
                <Trash2 size={20} />
                <span>Lixeira</span>
              </button>
            </>
          )}
        </div>
      )}
      <input
        ref={input}
        className="hidden"
        aria-label="Importar arquivos locais"
        type="file"
        multiple
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          if (e.target.files) void importFiles(e.target.files);
        }}
      />
      <input
        ref={camera}
        className="hidden"
        aria-label="Adicionar mídia"
        type="file"
        accept="image/*,video/*,audio/*"
        capture="environment"
        multiple
        onChange={(e) => {
          if (e.target.files) void importFiles(e.target.files);
        }}
      />
      <Drawer
        open={!!sheet}
        onOpenChange={(open) => {
          if (!open) setSheet(null);
        }}
        shouldScaleBackground={false}
      >
        <DrawerContent className="action-sheet">
          <div className="sheet-heading">
            <div>
              <DrawerTitle>
                {sheet?.type === "add"
                  ? "Um novo começo"
                  : sheet?.type === "new"
                    ? "Nova pasta"
                    : sheet?.type === "rename"
                      ? "Renomear"
                      : sheet?.type === "sort"
                        ? "Organizar por"
                        : sheet?.type === "move"
                          ? "Mover para"
                          : sheet?.type === "copy"
                            ? "Copiar para"
                            : sheet?.type === "details"
                              ? "Detalhes do arquivo"
                              : sheet?.type === "help"
                                ? "Seu espaço, suas regras"
                                : sheet?.type === "empty"
                                  ? "Esvaziar a lixeira?"
                                  : (activeEntry?.name ?? "Arquivo")}
              </DrawerTitle>
              <DrawerDescription>
                {sheet?.type === "help"
                  ? "Privado por natureza. Simples por escolha."
                  : sheet?.type === "move" || sheet?.type === "copy"
                    ? "Escolha a pasta de destino."
                    : sheet?.type === "empty"
                      ? "Esta ação é permanente e não pode ser desfeita."
                      : "Organize do seu jeito."}
              </DrawerDescription>
            </div>
            <button
              className="icon-button"
              aria-label="Fechar painel"
              onClick={() => setSheet(null)}
            >
              <X size={21} />
            </button>
          </div>
          <div className="sheet-body">
            {sheet?.type === "add" && (
              <>
                <SheetAction
                  icon={FolderPlus}
                  title="Nova pasta"
                  description="Dê um lugar às suas ideias"
                  onClick={() => openSheet("new")}
                />
                <SheetAction
                  icon={Upload}
                  title="Importar arquivos"
                  description="Do seu dispositivo para seu espaço"
                  onClick={() => input.current?.click()}
                />
                <SheetAction
                  icon={Camera}
                  title="Adicionar mídia"
                  description="Tire uma foto ou escolha da galeria"
                  onClick={() => camera.current?.click()}
                />
                <button
                  className={`demo-button mobile-demo ${demo ? "enabled" : ""}`}
                  onClick={() => {
                    toggleDemo();
                    setSheet(null);
                  }}
                >
                  <Sparkles size={18} />
                  <span>Modo Demo</span>
                  <span className="demo-switch">
                    <span />
                  </span>
                </button>
              </>
            )}
            {(sheet?.type === "new" || sheet?.type === "rename") && (
              <form onSubmit={submitName}>
                <label className="field-label" htmlFor="item-name">
                  {sheet.type === "new" ? "Nome da pasta" : "Nome do item"}
                </label>
                <input
                  autoFocus
                  id="item-name"
                  className="name-input"
                  placeholder="Ex.: Meu próximo projeto"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                {error && (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                )}
                <button type="submit" className="primary-button wide">
                  {sheet.type === "new" ? "Criar pasta" : "Salvar nome"}
                  <Check size={17} />
                </button>
              </form>
            )}
            {sheet?.type === "sort" &&
              [
                { id: "name", label: "Nome", detail: "De A a Z" },
                { id: "date", label: "Data", detail: "Mais recentes primeiro" },
                { id: "size", label: "Tamanho", detail: "Maiores primeiro" },
                { id: "type", label: "Tipo", detail: "Agrupar por formato" },
              ].map((s) => (
                <button
                  className="sort-option"
                  key={s.id}
                  onClick={() => {
                    updateSearch({ sort: s.id });
                    setSheet(null);
                  }}
                >
                  <span>
                    <strong>{s.label}</strong>
                    <small>{s.detail}</small>
                  </span>
                  {sort === s.id && <Check size={20} />}
                </button>
              ))}
            {sheet?.type === "menu" &&
              activeEntry &&
              (activeEntry.trashed ? (
                <>
                  <SheetAction
                    icon={RotateCcw}
                    title="Restaurar"
                    onClick={() => trash(sheet.ids, false)}
                  />
                  <SheetAction
                    icon={Info}
                    title="Detalhes"
                    onClick={() => openSheet("details", sheet.ids)}
                  />
                </>
              ) : (
                <>
                  <SheetAction
                    icon={Pencil}
                    title="Renomear"
                    onClick={() => openSheet("rename", sheet.ids)}
                  />
                  <SheetAction
                    icon={Star}
                    title={
                      activeEntry.favorite ? "Remover dos favoritos" : "Adicionar aos favoritos"
                    }
                    onClick={() => favorite(sheet.ids)}
                  />
                  <div className="sheet-action-grid">
                    <SheetAction
                      icon={Move}
                      title="Mover"
                      onClick={() => openSheet("move", sheet.ids)}
                    />
                    <SheetAction
                      icon={Copy}
                      title="Copiar"
                      onClick={() => openSheet("copy", sheet.ids)}
                    />
                  </div>
                  <SheetAction
                    icon={Copy}
                    title="Duplicar"
                    onClick={() => void copyItems(sheet.ids, activeEntry.parent)}
                  />
                  {activeEntry.kind !== "folder" && (
                    <div className="sheet-action-grid">
                      <SheetAction
                        icon={Download}
                        title="Baixar"
                        onClick={() => void deliver(sheet.ids)}
                      />
                      <SheetAction
                        icon={Share2}
                        title="Compartilhar"
                        onClick={() => void deliver(sheet.ids, true)}
                      />
                    </div>
                  )}
                  <SheetAction
                    icon={Info}
                    title="Detalhes"
                    onClick={() => openSheet("details", sheet.ids)}
                  />
                  <SheetAction
                    icon={Trash2}
                    title="Enviar para lixeira"
                    danger
                    onClick={() => trash(sheet.ids, true)}
                  />
                </>
              ))}
            {(sheet?.type === "move" || sheet?.type === "copy") && (
              <>
                <button
                  className="destination"
                  disabled={busy}
                  onClick={() => void chooseDestination("root")}
                >
                  <HardDrive size={20} />
                  <span>
                    Meu espaço<small>Pasta principal</small>
                  </span>
                  <ChevronRight size={17} />
                </button>
                {entries
                  .filter(
                    (e) =>
                      e.kind === "folder" &&
                      !e.trashed &&
                      validDestination(entries, sheet.ids, e.id),
                  )
                  .map((e) => (
                    <button
                      className="destination"
                      key={e.id}
                      disabled={busy}
                      onClick={() => void chooseDestination(e.id)}
                    >
                      <Folder size={21} />
                      <span>
                        {e.name}
                        <small>
                          {entries.find((x) => x.id === e.parent)?.name ?? "Meu espaço"}
                        </small>
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  ))}
                {error && (
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                )}
                {busy && <p>Copiando arquivos…</p>}
              </>
            )}
            {sheet?.type === "details" && activeEntry && (
              <dl className="details-list">
                <div>
                  <dt>Nome</dt>
                  <dd>{activeEntry.name}</dd>
                </div>
                <div>
                  <dt>Tipo</dt>
                  <dd>{labels[activeEntry.kind]}</dd>
                </div>
                <div>
                  <dt>Tamanho</dt>
                  <dd>{bytes(activeEntry.size)}</dd>
                </div>
                <div>
                  <dt>Modificado</dt>
                  <dd>{date(activeEntry.modified)}</dd>
                </div>
                <div>
                  <dt>Local</dt>
                  <dd>{entries.find((e) => e.id === activeEntry.parent)?.name ?? "Meu espaço"}</dd>
                </div>
                <div>
                  <dt>Origem</dt>
                  <dd>{activeEntry.demo ? "Demonstração" : "Importado deste dispositivo"}</dd>
                </div>
              </dl>
            )}
            {sheet?.type === "help" && (
              <div className="help-content">
                <ShieldCheck size={38} />
                <h3>Nenhum arquivo sai daqui.</h3>
                <p>
                  O Folio guarda os arquivos importados e suas preferências apenas neste navegador.
                  Não há envio de arquivos para um servidor.
                </p>
                <p>
                  Renomear, mover e excluir afeta somente as cópias no Folio. Os arquivos originais
                  do dispositivo não são alterados.
                </p>
                <div className="info-note">
                  Limpar os dados do navegador remove seu espaço. Baixe os arquivos importantes para
                  manter uma cópia. O espaço disponível depende do seu dispositivo.
                </div>
                <p>
                  O Modo Demo oferece exemplos ilustrativos. PDFs, áudio e vídeo podem ser
                  visualizados ao importar arquivos reais, conforme o suporte do navegador.
                </p>
              </div>
            )}
            {sheet?.type === "empty" && (
              <>
                <p className="empty-confirm">
                  Todos os {entries.filter((e) => e.trashed).length} itens da lixeira serão
                  removidos deste espaço. Os originais no dispositivo não serão alterados.
                </p>
                <button
                  className="primary-button danger-button wide"
                  onClick={() => {
                    const ids = entries.filter((e) => e.trashed).map((e) => e.id);
                    setEntries((prev) => prev.filter((e) => !e.trashed));
                    for (const id of ids) void deleteBlob(id).catch(() => {});
                    setSheet(null);
                    toast.success("Lixeira esvaziada");
                  }}
                >
                  Excluir permanentemente <Trash2 size={18} />
                </button>
              </>
            )}
          </div>
        </DrawerContent>
      </Drawer>
      <Preview
        entry={preview}
        onClose={() => setPreview(null)}
        onDownload={(e) => void deliver([e.id])}
      />
      <Toaster position="bottom-center" richColors theme={dark ? "dark" : "light"} />
      <span className="sr-only" aria-live="polite">
        {ready ? "Seu espaço está pronto" : "Carregando seu espaço"}
      </span>
    </div>
  );
}
type DirectoryHandle = {
  kind: "directory";
  name: string;
  values: () => AsyncIterable<DirectoryHandle | LocalFileHandle>;
};
type LocalFileHandle = { kind: "file"; getFile: () => Promise<globalThis.File> };
function SheetAction({
  icon: Icon,
  title,
  description,
  onClick,
  danger = false,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button className={`sheet-action ${danger ? "danger-text" : ""}`} onClick={onClick}>
      <span className="sheet-action-icon">
        <Icon size={21} />
      </span>
      <span>
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
function Preview({
  entry,
  onClose,
  onDownload,
}: {
  entry: Entry | null;
  onClose: () => void;
  onDownload: (e: Entry) => void;
}) {
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(1);
  const points = useRef(new Map<number, { x: number; y: number }>());
  const distance = useRef(0);
  useEffect(() => {
    setUrl("");
    setText("");
    setError("");
    setZoom(1);
    points.current.clear();
    if (!entry) return;
    let cancelled = false;
    let objectUrl = "";
    void blobFor(entry)
      .then(async (blob) => {
        if (
          entry.kind === "doc" &&
          (entry.mime.startsWith("text/") ||
            ["txt", "md", "json", "csv", "log", "xml", "html", "css", "js"].includes(
              entry.name.split(".").pop()?.toLowerCase() ?? "",
            ))
        ) {
          const data = await blob.text();
          if (!cancelled) setText(data);
        } else {
          objectUrl = URL.createObjectURL(blob);
          if (!cancelled) setUrl(objectUrl);
        }
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "Não foi possível abrir o arquivo.");
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [entry]);
  function pinch(ev: PointerEvent) {
    if (!points.current.has(ev.pointerId)) return;
    points.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const [a, b] = Array.from(points.current.values());
    if (a && b) {
      const next = Math.hypot(a.x - b.x, a.y - b.y);
      if (distance.current)
        setZoom((z) => Math.min(4, Math.max(0.5, (z * next) / distance.current)));
      distance.current = next;
    }
  }
  return (
    <Dialog
      open={!!entry}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogPortal>
        <DialogOverlay />
        <DialogPrimitive.Content className="preview-dialog">
          <header>
            <button className="icon-button" aria-label="Fechar visualizador" onClick={onClose}>
              <ArrowLeft size={22} />
            </button>
            <div>
              <DialogTitle>{entry?.name}</DialogTitle>
              <DialogDescription>
                {entry ? `${labels[entry.kind]} · ${bytes(entry.size)}` : ""}
              </DialogDescription>
            </div>
            {entry && (
              <button className="outline-button" onClick={() => onDownload(entry)}>
                <Download size={18} />
                <span>Baixar</span>
              </button>
            )}
          </header>
          <div className={`preview-body preview-${entry?.kind}`}>
            {error ? (
              <p role="alert">{error}</p>
            ) : entry?.kind === "image" && url ? (
              <div
                className="image-viewer"
                onPointerDown={(ev) => {
                  ev.currentTarget.setPointerCapture(ev.pointerId);
                  points.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
                }}
                onPointerMove={pinch}
                onPointerUp={(ev) => {
                  points.current.delete(ev.pointerId);
                  distance.current = 0;
                }}
                onPointerCancel={(ev) => {
                  points.current.delete(ev.pointerId);
                  distance.current = 0;
                }}
              >
                <img src={url} alt={entry.name} style={{ transform: `scale(${zoom})` }} />
              </div>
            ) : entry?.kind === "audio" && url ? (
              <div className="audio-viewer">
                <Music2 size={70} strokeWidth={1} />
                <h2>{entry.name}</h2>
                <audio
                  controls
                  src={url}
                  onError={() =>
                    setError("Este formato de áudio não é compatível com seu navegador.")
                  }
                />
              </div>
            ) : entry?.kind === "video" && url ? (
              <video
                controls
                src={url}
                onError={() =>
                  setError("Este formato de vídeo não é compatível com seu navegador.")
                }
              />
            ) : entry?.kind === "pdf" && url ? (
              <iframe src={url} title={`PDF ${entry.name}`} />
            ) : text ? (
              <pre>{text}</pre>
            ) : url ? (
              <div className="unsupported">
                <File size={60} strokeWidth={1} />
                <h2>Este formato precisa de outro aplicativo.</h2>
                <p>Baixe o arquivo para abrir no seu dispositivo.</p>
                <button className="primary-button" onClick={() => entry && onDownload(entry)}>
                  <Download size={18} />
                  Baixar arquivo
                </button>
              </div>
            ) : (
              <p>Preparando visualização…</p>
            )}
          </div>
          {entry?.kind === "image" && (
            <div className="zoom-controls">
              <button
                className="icon-button"
                aria-label="Diminuir zoom"
                onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
              >
                <ZoomOut size={20} />
              </button>
              <button onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
              <button
                className="icon-button"
                aria-label="Aumentar zoom"
                onClick={() => setZoom((z) => Math.min(4, z + 0.25))}
              >
                <ZoomIn size={20} />
              </button>
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}
