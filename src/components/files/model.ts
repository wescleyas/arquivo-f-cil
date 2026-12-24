export type Kind = "folder" | "image" | "doc" | "pdf" | "audio" | "video" | "archive";
export type Entry = {
  id: string;
  name: string;
  kind: Kind;
  parent: string;
  size: number;
  modified: number;
  favorite: boolean;
  trashed: boolean;
  opened: number;
  mime: string;
  content?: string;
  demo?: boolean;
};
export type Sort = "name" | "date" | "size" | "type";
export function kindOf(name: string, mime = ""): Kind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (
    mime.startsWith("image/") ||
    ["jpg", "jpeg", "png", "webp", "gif", "svg", "heic"].includes(ext)
  )
    return "image";
  if (mime.startsWith("audio/") || ["mp3", "wav", "ogg", "m4a"].includes(ext)) return "audio";
  if (mime.startsWith("video/") || ["mp4", "mov", "webm"].includes(ext)) return "video";
  if (ext === "pdf") return "pdf";
  if (["zip", "rar", "7z", "tar", "gz"].includes(ext)) return "archive";
  return "doc";
}
export function descendants(entries: Entry[], ids: string[]): Set<string> {
  const set = new Set(ids);
  let more = true;
  while (more) {
    more = false;
    for (const e of entries)
      if (set.has(e.parent) && !set.has(e.id)) {
        set.add(e.id);
        more = true;
      }
  }
  return set;
}
export function trashEntries(entries: Entry[], ids: string[], trashed: boolean): Entry[] {
  const all = descendants(entries, ids);
  return entries.map((e) => (all.has(e.id) ? { ...e, trashed } : e));
}
export function validDestination(entries: Entry[], ids: string[], destination: string): boolean {
  return (
    !descendants(entries, ids).has(destination) &&
    (destination === "root" ||
      entries.some((e) => e.id === destination && e.kind === "folder" && !e.trashed))
  );
}
export function visibleEntries(
  entries: Entry[],
  tab: string,
  parent: string,
  query: string,
  kind: string,
  sort: string,
): Entry[] {
  return entries
    .filter((e) => {
      if (tab === "trash" ? !e.trashed : e.trashed) return false;
      if (tab === "favorites" && !e.favorite) return false;
      if (tab === "recent" && !e.opened) return false;
      if (tab === "files" && !query && !kind && e.parent !== parent) return false;
      if (query && !e.name.toLocaleLowerCase("pt-BR").includes(query.toLocaleLowerCase("pt-BR")))
        return false;
      return !kind || e.kind === kind;
    })
    .sort((a, b) => {
      if (tab === "recent") return b.opened - a.opened;
      if (a.kind === "folder" && b.kind !== "folder") return -1;
      if (a.kind !== "folder" && b.kind === "folder") return 1;
      if (sort === "date") return b.modified - a.modified;
      if (sort === "size") return b.size - a.size;
      if (sort === "type")
        return a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name, "pt-BR");
      return a.name.localeCompare(b.name, "pt-BR");
    });
}
export function bytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1048576) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / 1048576).toFixed(1)} MB`;
}
export function makeDemo(): Entry[] {
  const base = new Date("2026-12-23T12:00:00").getTime();
  const folder = (id: string, name: string, favorite = false): Entry => ({
    id,
    name,
    kind: "folder",
    parent: "root",
    size: 0,
    modified: base,
    favorite,
    trashed: false,
    opened: 0,
    mime: "",
    demo: true,
  });
  const file = (
    id: string,
    name: string,
    kind: Kind,
    size: number,
    parent = "root",
    favorite = false,
  ): Entry => ({
    id,
    name,
    kind,
    size,
    parent,
    modified: base - Number(id.replace(/\D/g, "")) * 86400000,
    favorite,
    trashed: false,
    opened: base - Number(id.replace(/\D/g, "")) * 3600000,
    mime: kind === "image" ? "image/svg+xml" : "text/plain",
    content:
      kind === "doc"
        ? `# ${name.replace(/\.[^.]+$/, "")}\n\nUm espaço para suas ideias.\n\nPlanejamento do projeto\n──────────────────────\n• Organizar referências e documentos\n• Revisar os próximos passos\n• Compartilhar a versão final\n\nEste é um arquivo de demonstração. Importe seus arquivos para visualizar o conteúdo real.`
        : "",
    demo: true,
  });
  return [
    folder("projects", "Projetos", true),
    folder("personal", "Pessoal"),
    folder("photos", "Fotografias", true),
    folder("work", "Trabalho"),
    file("f1", "Serra ao amanhecer.svg", "image", 2048000, "root", true),
    file("f2", "Notas do projeto.txt", "doc", 2048),
    file("f3", "Geometria verde.svg", "image", 1580000),
    file("f4", "Ideias para 2027.md", "doc", 4096, "root", true),
    file("f5", "Briefing criativo.txt", "doc", 8192, "projects"),
    file("f6", "Lista de viagens.txt", "doc", 1024, "personal"),
    file("f7", "Dunas e silêncio.svg", "image", 3450000, "photos"),
    file("f8", "Reunião de equipe.md", "doc", 3072, "work"),
  ];
}
export function demoImage(entry: Entry): string {
  const art =
    entry.id === "f3"
      ? '<rect width="1000" height="650" fill="#d9e9dc"/><circle cx="500" cy="325" r="230" fill="#467258"/><circle cx="500" cy="325" r="170" fill="#a2bd83"/><path d="M0 650L650 0H1000V650Z" fill="#ecedcc" opacity=".5"/>'
      : entry.id === "f7"
        ? '<rect width="1000" height="650" fill="#e8dbbf"/><path d="M0 420Q300 170 1000 350V650H0Z" fill="#d1ab78"/><path d="M0 580Q480 200 1000 500V650H0Z" fill="#b78c5c"/>'
        : '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#bacace"/><stop offset="1" stop-color="#e8dfc8"/></linearGradient></defs><rect width="1000" height="650" fill="url(#sky)"/><circle cx="745" cy="160" r="62" fill="#efe8cf"/><path d="M0 480L240 180L450 380L660 230L1000 530V650H0Z" fill="#78928a"/><path d="M0 540L280 340L450 490L720 320L1000 500V650H0Z" fill="#456c60"/><path d="M0 650L250 500L490 570L800 440L1000 550V650Z" fill="#284e44"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 650">${art}</svg>`;
}
