// The fixed lists and wording of the file manager: tabs, file types, sort options and the text of each tab.
import {
  Clock3,
  FileArchive,
  FileText,
  Files,
  Film,
  Folder,
  Image as ImageIcon,
  Music2,
  Star,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import type { Kind, Sort, Tab } from "./model";

export const tabs: { id: Tab; name: string; icon: LucideIcon }[] = [
  { id: "files", name: "Arquivos", icon: Files },
  { id: "recent", name: "Recentes", icon: Clock3 },
  { id: "favorites", name: "Favoritos", icon: Star },
  { id: "trash", name: "Lixeira", icon: Trash2 },
];
export const tabOf = (value: string | undefined): Tab =>
  tabs.find((t) => t.id === value)?.id ?? "files";

export const categories: { kind: Kind; name: string; icon: LucideIcon }[] = [
  { kind: "image", name: "Imagens", icon: ImageIcon },
  { kind: "doc", name: "Documentos", icon: FileText },
  { kind: "pdf", name: "PDFs", icon: FileText },
  { kind: "audio", name: "Áudio", icon: Music2 },
  { kind: "video", name: "Vídeos", icon: Film },
  { kind: "archive", name: "Compactados", icon: FileArchive },
];
export const kindIcons: Record<Kind, LucideIcon> = {
  folder: Folder,
  image: ImageIcon,
  doc: FileText,
  pdf: FileText,
  audio: Music2,
  video: Film,
  archive: FileArchive,
};
export const kindLabels: Record<Kind, string> = {
  folder: "Pasta",
  image: "Imagem",
  doc: "Documento",
  pdf: "PDF",
  audio: "Áudio",
  video: "Vídeo",
  archive: "Compactado",
};
export const sortOptions: { id: Sort; label: string; detail: string }[] = [
  { id: "name", label: "Nome", detail: "De A a Z" },
  { id: "date", label: "Data", detail: "Mais recentes primeiro" },
  { id: "size", label: "Tamanho", detail: "Maiores primeiro" },
  { id: "type", label: "Tipo", detail: "Agrupar por formato" },
];

/** What each tab says: its heading, the title over its files and its empty state. */
export const tabCopy: Record<
  Tab,
  { heading: string; subtitle: string; section: string; emptyTitle: string; emptyText: string }
> = {
  files: {
    heading: "Seus arquivos, em ordem.",
    subtitle: "Menos bagunça. Mais espaço para o que importa.",
    section: "Arquivos",
    emptyTitle: "Um espaço cheio de possibilidades",
    emptyText: "Importe arquivos ou crie uma pasta para começar.",
  },
  recent: {
    heading: "Tudo que você abriu.",
    subtitle: "Retome de onde parou, sem procurar.",
    section: "Arquivos recentes",
    emptyTitle: "Seu próximo arquivo começa aqui",
    emptyText: "Abra um arquivo para encontrá-lo aqui.",
  },
  favorites: {
    heading: "Sempre por perto.",
    subtitle: "Os arquivos que importam, a um toque de distância.",
    section: "Seus favoritos",
    emptyTitle: "Guarde o que importa",
    emptyText: "Toque nas opções de um arquivo para favoritar.",
  },
  trash: {
    heading: "Uma segunda chance.",
    subtitle: "Restaure o que precisar. Seus arquivos continuam aqui.",
    section: "Na lixeira",
    emptyTitle: "Tudo em seu lugar",
    emptyText: "Sua lixeira está vazia.",
  },
};
export const searchCopy = {
  section: "Arquivos encontrados",
  emptyTitle: "Nenhum arquivo encontrado",
  emptyText: "Experimente outro nome ou limpe os filtros.",
};

export type SheetType =
  "add" | "new" | "rename" | "menu" | "sort" | "move" | "copy" | "details" | "help" | "empty";
/** The title of each bottom panel; the item's menu shows the item's own name instead. */
export const sheetTitles: Record<Exclude<SheetType, "menu">, string> = {
  add: "Um novo começo",
  new: "Nova pasta",
  rename: "Renomear",
  sort: "Organizar por",
  move: "Mover para",
  copy: "Copiar para",
  details: "Detalhes do arquivo",
  help: "Seu espaço, suas regras",
  empty: "Esvaziar a lixeira?",
};
export function sheetDescription(type: SheetType | undefined): string {
  if (type === "help") return "Privado por natureza. Simples por escolha.";
  if (type === "move" || type === "copy") return "Escolha a pasta de destino.";
  if (type === "empty") return "Esta ação é permanente e não pode ser desfeita.";
  return "Organize do seu jeito.";
}

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
});
export const formatDate = (value: number) => dateFormat.format(value);
