import { describe, expect, it } from "vitest";
import { makeDemo } from "@/components/files/demo";
import {
  breadcrumb,
  copyName,
  kindOf,
  moveConflict,
  nameProblem,
  planCopies,
  tally,
  trashEntries,
  validDestination,
  visibleEntries,
} from "@/components/files/model";
describe("Regras do gerenciador", () => {
  it("exclui e restaura uma pasta junto com seu conteúdo", () => {
    const original = makeDemo();
    const deleted = trashEntries(original, ["projects"], true);
    expect(deleted.find((e) => e.id === "f5")?.trashed).toBe(true);
    expect(deleted.find((e) => e.id === "f2")?.trashed).toBe(false);
    expect(trashEntries(deleted, ["projects"], false)).toEqual(original);
  });
  it("não permite mover uma pasta para ela mesma ou uma subpasta", () => {
    const entries = makeDemo();
    entries.push({ ...entries[0]!, id: "child", parent: "projects" });
    expect(validDestination(entries, ["projects"], "child")).toBe(false);
    expect(validDestination(entries, ["projects"], "projects")).toBe(false);
    expect(validDestination(entries, ["projects"], "personal")).toBe(true);
  });
  it("favoritos e recentes não mostram itens na lixeira", () => {
    const entries = trashEntries(makeDemo(), ["f1"], true);
    expect(
      visibleEntries(entries, "favorites", "root", "", "", "name").some((e) => e.id === "f1"),
    ).toBe(false);
    expect(
      visibleEntries(entries, "recent", "root", "", "", "date").some((e) => e.id === "f1"),
    ).toBe(false);
    expect(
      visibleEntries(entries, "trash", "root", "", "", "name").some((e) => e.id === "f1"),
    ).toBe(true);
  });
  it("busca instantânea por tipo encontra arquivos dentro de pastas", () => {
    const result = visibleEntries(makeDemo(), "files", "root", "briefing", "doc", "name");
    expect(result.map((e) => e.id)).toEqual(["f5"]);
  });
  it("reconhece imagens, áudio, vídeo, PDF e compactados", () => {
    expect(kindOf("foto.jpg")).toBe("image");
    expect(kindOf("musica.mp3")).toBe("audio");
    expect(kindOf("filme.mp4")).toBe("video");
    expect(kindOf("contrato.pdf")).toBe("pdf");
    expect(kindOf("backup.zip")).toBe("archive");
  });
  it("não aceita nome vazio, com barra ou repetido na mesma pasta", () => {
    const entries = makeDemo();
    expect(nameProblem(entries, "", "root")).not.toBeNull();
    expect(nameProblem(entries, "a/b", "root")).not.toBeNull();
    expect(nameProblem(entries, "Projetos", "root")).not.toBeNull();
    expect(nameProblem(entries, "Projetos", "root", "projects")).toBeNull();
    expect(nameProblem(entries, "Projetos", "personal")).toBeNull();
  });
  it("uma cópia na mesma pasta ganha um nome novo, antes da extensão", () => {
    const entries = makeDemo();
    const note = entries.find((e) => e.id === "f2")!;
    expect(copyName(note, "projects", entries, [])).toBe("Notas do projeto.txt");
    expect(copyName(note, "root", entries, [])).toBe("Notas do projeto (cópia).txt");
    const first = { ...note, id: "c1", name: "Notas do projeto (cópia).txt" };
    expect(copyName(note, "root", [...entries, first], [])).toBe("Notas do projeto (cópia 2).txt");
  });
  it("copiar uma pasta leva junto o que está dentro dela", () => {
    let n = 0;
    const plan = planCopies(makeDemo(), ["projects"], "personal", () => `n${++n}`, 5);
    const folder = plan.find((item) => item.source.id === "projects")!.copy;
    const child = plan.find((item) => item.source.id === "f5")!.copy;
    expect(folder.parent).toBe("personal");
    expect(folder.name).toBe("Projetos");
    expect(child.parent).toBe(folder.id);
    expect(child.modified).toBe(5);
  });
  it("mover não deixa dois itens com o mesmo nome no destino", () => {
    const entries = makeDemo();
    entries.push({ ...entries.find((e) => e.id === "f5")!, id: "dup", parent: "personal" });
    expect(moveConflict(entries, ["f5"], "personal")).toBe(true);
    expect(moveConflict(entries, ["f5"], "work")).toBe(false);
  });
  it("o caminho mostra as pastas da principal até a aberta", () => {
    const entries = makeDemo();
    entries.push({ ...entries[0]!, id: "child", name: "2027", parent: "projects" });
    const open = entries.find((e) => e.id === "child");
    expect(breadcrumb(entries, open).map((e) => e.name)).toEqual(["Projetos", "2027"]);
  });
  it("conta os itens de cada pasta, de cada tipo e os favoritos sem contar a lixeira", () => {
    const entries = trashEntries(makeDemo(), ["f5"], true);
    const counts = tally(entries);
    // Projetos só tinha o Briefing criativo, agora na lixeira; Fotografias tem uma imagem.
    expect(counts.children.get("projects")).toBeUndefined();
    expect(counts.children.get("photos")).toBe(1);
    expect(counts.children.get("root")).toBe(8);
    expect(counts.kinds.image).toBe(3);
    expect(counts.kinds.doc).toBe(4);
    expect(counts.kinds.folder).toBe(4);
    expect(counts.favorites).toBe(4);
    expect(counts.files).toBe(7);
    expect(counts.size).toBe(2048000 + 2048 + 1580000 + 4096 + 1024 + 3450000 + 3072);
  });
});
