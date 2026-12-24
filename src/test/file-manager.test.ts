import { describe, expect, it } from "vitest";
import {
  makeDemo,
  trashEntries,
  validDestination,
  visibleEntries,
  kindOf,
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
});
