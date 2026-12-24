import { describe, expect, test } from "bun:test";

import { isAtOrUnder, pendriveCopy, folderNameProblem, pasteProblem, type Pending, formatBytes, isRemovableUri, kindOf, nameFromUri, pendriveState, phonePlaces, pickerStartUri, sortEntries, type Volume } from "./files";

const phone: Volume = { id: "primary", name: "Armazenamento interno", removable: false, primary: true, mounted: true, readOnly: false, initialUri: null };
const stick: Volume = { id: "3A1F-08C2", name: "SanDisk", removable: true, primary: false, mounted: true, readOnly: false, initialUri: null };

describe("pendrive", () => {
  test("nenhum pendrive quando só existe o armazenamento do celular", () => {
    expect(pendriveState({ volumes: [phone], usbStorageDevices: 0 }).state).toBe("none");
  });
  test("conectado quando um volume removível está montado", () => {
    const result = pendriveState({ volumes: [phone, stick], usbStorageDevices: 1 });
    expect(result).toEqual({ state: "connected", volume: stick });
  });
  test("preparando quando o pendrive foi plugado e ainda não está pronto", () => {
    expect(pendriveState({ volumes: [phone, { ...stick, mounted: false }], usbStorageDevices: 1 }).state).toBe("preparing");
  });
  test("removido volta para nenhum", () => {
    expect(pendriveState({ volumes: [phone, { ...stick, mounted: false }], usbStorageDevices: 0 }).state).toBe("none");
  });
  test("o seletor de pastas abre no pendrive", () => {
    expect(pickerStartUri(stick)).toBe("content://com.android.externalstorage.documents/document/3A1F-08C2%3A");
    expect(pickerStartUri(phone)).toBeNull();
  });
});

describe("pastas", () => {
  test("reconhece pasta do pendrive e pasta do celular", () => {
    expect(isRemovableUri("content://com.android.externalstorage.documents/tree/3A1F-08C2%3AFotos")).toBe(true);
    expect(isRemovableUri("content://com.android.externalstorage.documents/tree/primary%3ADownload")).toBe(false);
  });
  test("pastas vêm antes e os nomes seguem a ordem de leitura", () => {
    const sorted = sortEntries([
      { name: "Foto 10.jpg", isFolder: false },
      { name: "Foto 2.jpg", isFolder: false },
      { name: "Viagem", isFolder: true },
    ]);
    expect(sorted.map((item) => item.name)).toEqual(["Viagem", "Foto 2.jpg", "Foto 10.jpg"]);
  });
  test("tipos, tamanhos e nomes", () => {
    expect(kindOf("contrato.PDF")).toBe("pdf");
    expect(kindOf("Fotos", true)).toBe("folder");
    expect(formatBytes(1536)).toBe("1,5 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5 MB");
    expect(nameFromUri("content://com.android.externalstorage.documents/tree/primary%3ADownload")).toBe("Download");
  });
});

describe("criar, copiar e mover", () => {
  const photo: Pending = { mode: "copy", uri: "x://a/Foto.jpg", name: "Foto.jpg", isFolder: false, parentUri: "x://a" };
  const folder: Pending = { mode: "move", uri: "x://a/Praia", name: "Praia", isFolder: true, parentUri: "x://a" };

  test("pasta nova precisa de um nome que ainda não existe", () => {
    expect(folderNameProblem("   ", [])).not.toBeNull();
    expect(folderNameProblem("Notas/2026", [])).not.toBeNull();
    expect(folderNameProblem("praia", ["Praia"])).not.toBeNull();
    expect(folderNameProblem(" Viagem ", ["Praia"])).toBeNull();
  });
  test("copiar ou mover nunca substitui um item com o mesmo nome", () => {
    expect(pasteProblem(photo, "x://b", ["foto.JPG"])).not.toBeNull();
    expect(pasteProblem(photo, "x://b", ["Outra.jpg"])).toBeNull();
  });
  test("mover para a pasta onde o item já está é recusado", () => {
    expect(pasteProblem({ ...photo, mode: "move" }, "x://a", [])).not.toBeNull();
    expect(pasteProblem({ ...photo, mode: "move" }, "x://b", [])).toBeNull();
  });
  test("uma pasta não vai para dentro dela mesma", () => {
    expect(pasteProblem(folder, "x://a/Praia", [])).not.toBeNull();
    expect(pasteProblem(folder, "x://a/Praia/Sul", [])).not.toBeNull();
    expect(pasteProblem(folder, "x://a/Praia%2FSul", [])).not.toBeNull();
    expect(pasteProblem(folder, "x://a/Praia grande", [])).toBeNull();
  });
});

describe("memória do celular", () => {
  test("mostra a memória inteira e só as pastas padrão que existem no aparelho", () => {
    const places = phonePlaces("file:///storage/emulated/0/", ["Android", "DCIM", "download", "Minhas coisas"]);
    expect(places.map((place) => place.label)).toEqual(["Memória interna", "Downloads", "Câmera"]);
    expect(places[0]?.uri).toBe("file:///storage/emulated/0");
    expect(places[1]?.uri).toBe("file:///storage/emulated/0/download");
  });
  test("uma pasta não vai para dentro dela mesma, com ou sem barra no fim do endereço", () => {
    const pending: Pending = { mode: "move", uri: "file:///storage/emulated/0/Fotos/", name: "Fotos", isFolder: true, parentUri: "file:///storage/emulated/0" };
    expect(pasteProblem(pending, "file:///storage/emulated/0/Fotos/Praia/", [])).toBe("Uma pasta não pode ir para dentro dela mesma");
    expect(pasteProblem(pending, "file:///storage/emulated/0/Fotos2", [])).toBeNull();
    expect(pasteProblem(pending, "file:///storage/emulated/0/", [])).toBe("Este item já está nesta pasta");
  });
});

describe("faixa do pendrive", () => {
  test("mostra o nome do pendrive conectado e avisa quando é somente leitura", () => {
    expect(pendriveCopy({ state: "connected", volume: { ...stick, name: " SanDisk " } }, true)).toEqual({ status: "Conectado", title: "SanDisk", line: null });
    expect(pendriveCopy({ state: "connected", volume: { ...stick, readOnly: true } }, true).line).toBe("Somente leitura.");
  });
  test("sem detecção automática, pede para escolher o pendrive", () => {
    expect(pendriveCopy({ state: "none" }, false).title).toBe("Escolha o pendrive");
    expect(pendriveCopy({ state: "none" }, true).title).toBe("Nenhum pendrive");
    expect(pendriveCopy({ state: "preparing" }, true).title).toBe("Lendo o pendrive");
  });
  test("um endereço está em uma pasta quando é ela mesma ou algo dentro dela", () => {
    expect(isAtOrUnder("x://a/Praia", "x://a/Praia")).toBe(true);
    expect(isAtOrUnder("x://a/Praia/Sol.jpg", "x://a/Praia")).toBe(true);
    expect(isAtOrUnder("x://a/Praia 2", "x://a/Praia")).toBe(false);
  });
});
