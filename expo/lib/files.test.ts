import { describe, expect, test } from "bun:test";

import {
  folderNameProblem,
  formatBytes,
  isAtOrUnder,
  itemsLabel,
  kindOf,
  nameFromUri,
  pasteProblem,
  phonePlaces,
  renameProblem,
  selectionTitle,
  sortEntries,
  toggleSelected,
  usedShare,
  type Pending, breakable, changedSince, countLabel, findingsToView, keepKnown, freeName, hasPreview, isZip, mediaOf, planExtraction, statsLabel, viewerPosition, mimeOf, followIndex, kindLabel, locationLabel, longDate, shortTime, whatsappPlaces,
  collectionOf, extensionsShown, matchesName, parentOf, pinnedCollections, spaceShares, spreadLabel, trashId, trashedAt,
  bestCopy, indexOfAddress, isLargeAndOld, isSetAside, leftoversIn, setAsideNames, spareCopies, withPins } from "./files";

describe("pastas", () => {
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
    expect(nameFromUri("file:///storage/emulated/0/Download/")).toBe("Download");
  });
  test("um endereço está em uma pasta quando é ela mesma ou algo dentro dela", () => {
    expect(isAtOrUnder("x://a/Praia", "x://a/Praia")).toBe(true);
    expect(isAtOrUnder("x://a/Praia/Sol.jpg", "x://a/Praia")).toBe(true);
    expect(isAtOrUnder("x://a/Praia 2", "x://a/Praia")).toBe(false);
  });
});

describe("criar, copiar e mover", () => {
  const photo: Pending = { mode: "copy", items: [{ uri: "x://a/Foto.jpg", name: "Foto.jpg", isFolder: false }] };
  const folder: Pending = { mode: "move", items: [{ uri: "x://a/Praia", name: "Praia", isFolder: true }] };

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
    expect(places.map((place) => place.label)).toEqual(["Memória interna", "Documentos", "Downloads"]);
    expect(places[0]?.uri).toBe("file:///storage/emulated/0");
    expect(places[2]?.uri).toBe("file:///storage/emulated/0/download");
  });
  test("as pastas da tela inicial ficam em ordem alfabética, depois da memória inteira", () => {
    const places = phonePlaces("file:///storage/emulated/0", ["Download", "DCIM", "Pictures", "Movies", "Music", "Documents"]);
    expect(places.map((place) => place.label)).toEqual([
      "Memória interna", "Documentos", "Downloads", "Imagens", "Músicas", "Vídeos",
    ]);
  });
  test("dentro de uma pasta, a ordem alfabética ignora maiúsculas e acentos", () => {
    const sorted = sortEntries(
      ["zebra", "Água", "banco", "Álbum", "abacaxi", "Casa"].map((name) => ({ name, isFolder: true })),
    );
    expect(sorted.map((item) => item.name)).toEqual(["abacaxi", "Água", "Álbum", "banco", "Casa", "zebra"]);
  });
  test("uma pasta lida de novo sem mudanças não é desenhada de novo; só o item que mudou é trocado", () => {
    const read = (size: number) => [
      { uri: "a/Fotos", name: "Fotos", isFolder: true },
      { uri: "a/nota.txt", name: "nota.txt", isFolder: false, stamp: `${size}:1` },
    ];
    const first = read(10);
    expect(keepKnown(first, read(10))).toBe(first);
    const changed = keepKnown(first, read(20));
    expect(changed).not.toBe(first);
    expect(changed[0]).toBe(first[0]);
    expect(changed[1]).not.toBe(first[1]);
  });
  test("uma pasta não vai para dentro dela mesma, com ou sem barra no fim do endereço", () => {
    const pending: Pending = {
      mode: "move",
      items: [{ uri: "file:///storage/emulated/0/Fotos/", name: "Fotos", isFolder: true }],
    };
    expect(pasteProblem(pending, "file:///storage/emulated/0/Fotos/Praia/", [])).toBe("Uma pasta não pode ir para dentro dela mesma");
    expect(pasteProblem(pending, "file:///storage/emulated/0/Fotos2", [])).toBeNull();
    expect(pasteProblem(pending, "file:///storage/emulated/0/", [])).toBe("Este item já está nesta pasta");
  });
  test("a barra de espaço mostra a parte ocupada da memória", () => {
    expect(usedShare({ free: 32, total: 128 })).toBe(0.75);
    expect(usedShare({ free: 0, total: 0 })).toBe(0);
    expect(usedShare({ free: 200, total: 128 })).toBe(0);
  });
});

describe("renomear", () => {
  test("o novo nome não pode ser vazio, ter barra nem repetir outro item da pasta", () => {
    expect(renameProblem("  ", "Foto.jpg", ["Foto.jpg"])).not.toBeNull();
    expect(renameProblem("Fotos/2026", "Foto.jpg", ["Foto.jpg"])).not.toBeNull();
    expect(renameProblem("roteiro.PDF", "Foto.jpg", ["Foto.jpg", "Roteiro.pdf"])).not.toBeNull();
    expect(renameProblem("Praia.jpg", "Foto.jpg", ["Foto.jpg", "Roteiro.pdf"])).toBeNull();
  });
  test("o próprio nome do item não conta como repetido", () => {
    expect(renameProblem("foto.jpg", "Foto.jpg", ["Foto.jpg"])).toBeNull();
    expect(renameProblem("Foto.jpg", "Foto.jpg", ["Foto.jpg"])).toBeNull();
  });
});

describe("seleção múltipla", () => {
  const several: Pending = {
    mode: "copy",
    items: [
      { uri: "x://a/Foto.jpg", name: "Foto.jpg", isFolder: false },
      { uri: "x://a/Praia", name: "Praia", isFolder: true },
    ],
  };

  test("tocar em um item o põe na seleção e tocar de novo o tira", () => {
    expect(toggleSelected([], "a")).toEqual(["a"]);
    expect(toggleSelected(["a", "b"], "a")).toEqual(["b"]);
  });
  test("o título conta os itens selecionados", () => {
    expect(selectionTitle(0)).toBe("Selecionar itens");
    expect(selectionTitle(1)).toBe("1 selecionado");
    expect(selectionTitle(3)).toBe("3 selecionados");
  });
  test("vários itens são chamados pela quantidade e um só pelo nome", () => {
    expect(itemsLabel(several.items)).toBe("2 itens");
    expect(itemsLabel([several.items[0]!])).toBe("Foto.jpg");
  });
  test("colar vários itens é recusado se qualquer um já existir no destino, dizendo qual", () => {
    expect(pasteProblem(several, "x://b", ["praia"])).toBe("Já existe um item chamado Praia nesta pasta");
    expect(pasteProblem(several, "x://b", ["Outra"])).toBeNull();
  });
  test("vários itens não vão para dentro de uma pasta que está entre eles", () => {
    expect(pasteProblem(several, "x://a/Praia/Sul", [])).toBe("Uma pasta não pode ir para dentro dela mesma");
    expect(pasteProblem({ ...several, mode: "move" }, "x://a", [])).toBe("Estes itens já estão nesta pasta");
  });
});

describe("miniaturas", () => {
  test("só fotos e vídeos mostram a própria imagem", () => {
    expect(hasPreview("Praia.JPG")).toBe(true);
    expect(hasPreview("Festa.mp4")).toBe(true);
    expect(hasPreview("Boleto.pdf")).toBe(false);
    expect(hasPreview("Música.mp3")).toBe(false);
  });
});

describe("extrair zip", () => {
  test("só arquivos .zip são extraídos", () => {
    expect(isZip("Fotos.ZIP")).toBe(true);
    expect(isZip("Fotos.rar")).toBe(false);
  });
  test("arquivos soltos vão para uma pasta com o nome do zip", () => {
    expect(planExtraction("Fotos.zip", ["a.jpg", "b.jpg", "Notas/c.txt"], [])).toEqual({
      folder: "Fotos",
      entries: ["a.jpg", "b.jpg", "Notas/c.txt"],
      strip: 0,
      files: 3,
    });
  });
  test("um zip que já traz uma pasta única vira essa pasta, sem pasta dentro de pasta", () => {
    expect(planExtraction("baixado (1).zip", ["Viagem/", "Viagem/a.jpg", "Viagem/Praia/b.jpg"], [])).toEqual({
      folder: "Viagem",
      entries: ["Viagem/a.jpg", "Viagem/Praia/b.jpg"],
      strip: 7,
      files: 2,
    });
  });
  test("nunca substitui uma pasta que já existe: ganha um número", () => {
    expect(planExtraction("Fotos.zip", ["a.jpg"], ["Fotos", "fotos (2)"])?.folder).toBe("Fotos (3)");
    expect(freeName("Fotos", ["Outra"])).toBe("Fotos");
  });
  test("sobras de outros sistemas e caminhos para fora da pasta ficam de fora", () => {
    const plan = planExtraction("Pacote.zip", ["__MACOSX/._a.jpg", ".DS_Store", "Thumbs.db", "../fora.txt", "/etc/x", "C:\\x.txt", "pasta\\a.jpg"], []);
    expect(plan?.entries).toEqual(["pasta\\a.jpg"]);
    expect(plan?.folder).toBe("pasta");
  });
  test("um zip sem nada aproveitável não cria pasta", () => {
    expect(planExtraction("Vazio.zip", ["__MACOSX/", ".DS_Store"], [])).toBeNull();
    expect(planExtraction("Vazio.zip", [], [])).toBeNull();
  });
});

describe("o que uma pasta guarda", () => {
  test("no lugar de \"Pasta\" vai a quantidade de itens", () => {
    expect(countLabel(7)).toBe("7 itens");
    expect(countLabel(1)).toBe("1 item");
    expect(countLabel(0)).toBe("Vazia");
  });

  test("as pastas da tela inicial mostram o espaço usado e a quantidade de itens", () => {
    expect(statsLabel({ size: 889 * 1024 ** 2, items: 68 })).toBe("889 MB (68)");
    expect(statsLabel({ size: 3.4 * 1024 ** 3, items: 755 })).toBe("3,4 GB (755)");
    expect(statsLabel({ size: null, items: 7 })).toBe("7 itens");
  });
});

describe("visualizador", () => {
  test("percorre só as fotos e os vídeos da pasta, na ordem dela", () => {
    const entries = [
      { name: "Praia", isFolder: true },
      { name: "a.jpg", isFolder: false },
      { name: "b.pdf", isFolder: false },
      { name: "c.mp4", isFolder: false },
    ];
    expect(mediaOf(entries).map((entry) => entry.name)).toEqual(["a.jpg", "c.mp4"]);
    expect(viewerPosition(1, 2)).toBe("2 de 2");
  });
});

describe("WhatsApp, visualizador e detalhes", () => {
  const root = "file:///storage/emulated/0";
  test("o atalho do WhatsApp aponta para onde ele guarda os arquivos e entra na ordem alfabética", () => {
    const places = whatsappPlaces(root);
    expect(places[0]?.uri).toBe(`${root}/Android/media/com.whatsapp/WhatsApp/Media`);
    expect(places[1]?.uri).toBe(`${root}/WhatsApp/Media`);
    expect(places[2]?.uri).toBe(`${root}/Android/media/com.whatsapp.w4b/WhatsApp%20Business/Media`);
    // The newer place wins when both exist, and the shortcut appears once.
    const shown = phonePlaces(root, ["Pictures", "Movies"], [places[0]!, places[1]!]);
    expect(shown.map((place) => place.label)).toEqual(["Memória interna", "Documentos", "Imagens", "Vídeos", "WhatsApp"]);
    expect(shown[4]?.uri).toBe(places[0]!.uri);
    expect(phonePlaces(root, ["Pictures"]).map((place) => place.label)).toEqual(["Memória interna", "Documentos", "Imagens"]);
  });
  test("o visualizador acompanha o arquivo renomeado e fica no lugar quando ele é excluído", () => {
    expect(followIndex(["a", "b", "c"], ["a", "c", "z"], 1)).toBe(2);
    expect(followIndex(["a", "b", "c"], ["a", "c"], 1)).toBe(1);
    expect(followIndex(["a", "b", "c"], ["a", "b"], 2)).toBe(1);
    expect(followIndex(["a", "b", "c"], ["c", "a", "b"], 0)).toBe(1);
    expect(followIndex(["a"], [], 0)).toBe(0);
  });
  test("detalhes dizem o tipo, a data e o local em palavras", () => {
    expect(kindOf("PTT-20261224-WA0001.opus")).toBe("audio");
    expect(mimeOf("PTT-20261224-WA0001.opus")).toBe("audio/ogg");
    // An installer is handed over as one, so the phone offers to install it.
    expect(mimeOf("arquivo-facil.apk")).toBe("application/vnd.android.package-archive");
    expect(kindLabel("Praia.JPG")).toBe("Imagem (JPG)");
    expect(kindLabel("Contrato.pdf")).toBe("PDF");
    expect(kindLabel("Viagem", true)).toBe("Pasta");
    expect(kindLabel("Leia-me")).toBe("Documento");
    expect(longDate(new Date(2026, 11, 25, 18, 4).getTime())).toBe("25/12/2026 18:04");
    expect(shortTime(new Date(2026, 11, 25, 8, 4).getTime())).toBe("08:04");
    expect(locationLabel(`${root}/Pictures/Minha%20viagem`, root)).toBe("Memória interna › Pictures › Minha viagem");
    expect(locationLabel(root, root)).toBe("Memória interna");
    expect(locationLabel("exemplo://primary/Viagem", "exemplo://primary")).toBe("Memória interna › Viagem");
  });
});

describe("pedidos do prompt-18", () => {
  const root = "file:///storage/emulated/0";
  const file = (name: string, size: number, modified: number) => ({ name, isFolder: false, details: () => ({ size, modified }) });

  test("ordenar por data põe o mais novo primeiro e por tamanho, o maior; as pastas continuam na frente", () => {
    const items = [file("b.pdf", 10, 300), file("a.pdf", 30, 100), file("c.pdf", 20, 200), { name: "Zeta", isFolder: true }, { name: "Alfa", isFolder: true }];
    expect(sortEntries(items, "name").map((item) => item.name)).toEqual(["Alfa", "Zeta", "a.pdf", "b.pdf", "c.pdf"]);
    expect(sortEntries(items, "date").map((item) => item.name)).toEqual(["Alfa", "Zeta", "b.pdf", "c.pdf", "a.pdf"]);
    expect(sortEntries(items, "size").map((item) => item.name)).toEqual(["Alfa", "Zeta", "a.pdf", "c.pdf", "b.pdf"]);
  });
  test("a busca acha o nome sem ligar para maiúsculas e acentos", () => {
    expect(matchesName("Currículo 2026.docx", "curriculo")).toBe(true);
    expect(matchesName("Viagem", "ÁGE")).toBe(true);
    expect(matchesName("Viagem", "praia")).toBe(false);
    expect(matchesName("Viagem", "  ")).toBe(false);
  });
  test("a Câmera sai da tela inicial e Documentos reúne os documentos de toda a memória", () => {
    const places = phonePlaces(root, ["DCIM", "Pictures", "Movies"]);
    expect(places.map((place) => place.label)).toEqual(["Memória interna", "Documentos", "Imagens", "Vídeos"]);
    expect(places.find((place) => place.key === "documents")?.collection).toBe("documents");
    const documents = collectionOf("documents", root);
    expect(documents?.roots).toEqual([root]);
    expect(extensionsShown("docs")).toEqual(expect.arrayContaining(["pdf", "xls", "xlsx", "doc", "docx"]));
    expect(extensionsShown("docs")).not.toContain("jpg");
  });
  test("Imagens mostra Câmera, Download, Instagram e Screenshots; Vídeos mostra a Câmera", () => {
    const images = pinnedCollections(`${root}/Pictures`, root);
    expect(images.map((item) => item.label)).toEqual(["Câmera", "Download", "Instagram", "Screenshots"]);
    expect(images.every((item) => item.show === "image")).toBe(true);
    expect(images[0]?.roots).toEqual([`${root}/DCIM/Camera`]);
    expect(images[1]?.roots).toEqual([`${root}/Download`]);
    const videos = pinnedCollections(`${root}/Movies`, root);
    expect(videos.map((item) => [item.label, item.show, item.roots[0]])).toEqual([["Câmera", "video", `${root}/DCIM/Camera`]]);
    expect(pinnedCollections(`${root}/Download`, root)).toEqual([]);
    expect(pinnedCollections(`${root}/Viagem/Pictures`, root)).toEqual([]);
    expect(extensionsShown("image")).toContain("jpg");
    expect(extensionsShown("video")).toEqual(expect.arrayContaining(["mp4", "mov"]));
    expect(extensionsShown("recent")).toEqual([]);
  });
  test("o espaço por tipo nunca passa do que está em uso", () => {
    const shares = spaceShares([10, 20, 5, 5], { free: 60, total: 100 });
    expect(shares.kinds).toEqual([0.1, 0.2, 0.05, 0.05]);
    expect(shares.other).toBeCloseTo(0);
    const half = spaceShares([10, 10, 0, 0], { free: 60, total: 100 });
    expect(half.other).toBeCloseTo(0.2);
    const over = spaceShares([40, 40, 0, 0], { free: 60, total: 100 });
    expect(over.kinds[0]! + over.kinds[1]!).toBeCloseTo(0.4);
    expect(over.other).toBeCloseTo(0);
  });
  test("o que vai para a lixeira guarda o momento da exclusão e a pasta de origem é a do próprio item", () => {
    expect(parentOf(`${root}/Viagem/Praia.jpg`)).toBe(`${root}/Viagem`);
    expect(trashId(1700, [])).toBe("1700");
    expect(trashId(1700, ["1700"])).toBe("1700-2");
    expect(trashedAt("1700-2")).toBe(1700);
    expect(trashedAt("coisa")).toBe(0);
    expect(spreadLabel("3 MB", `${root}/Viagem/Praia.jpg`)).toBe("3 MB · Viagem");
  });
  test("mover itens de pastas diferentes recusa a pasta onde algum deles já está", () => {
    const pending: Pending = {
      mode: "move",
      items: [
        { uri: "x://a/Foto.jpg", name: "Foto.jpg", isFolder: false },
        { uri: "x://b/Nota.pdf", name: "Nota.pdf", isFolder: false },
      ],
    };
    expect(pasteProblem(pending, "x://b", [])).not.toBeNull();
    expect(pasteProblem(pending, "x://c", [])).toBeNull();
  });
});

describe("pedidos do prompt-19", () => {
  const root = "file:///storage/emulated/0";

  test("toda pasta mostra o espaço ocupado e a quantidade de itens; a vazia diz que está vazia", () => {
    expect(statsLabel({ items: 56, size: 5.6 * 1024 * 1024 })).toBe("5,6 MB (56)");
    expect(statsLabel({ items: 0, size: 0 })).toBe("Vazia");
  });

  test("dentro de Imagens a pasta WhatsApp fica de fora; nas outras pastas, não", () => {
    const names = setAsideNames(`${root}/Pictures`, root);
    expect(isSetAside("WhatsApp", names)).toBe(true);
    expect(isSetAside("Viagem", names)).toBe(false);
    expect(setAsideNames(`${root}/Download`, root)).toEqual([]);
  });

  test("em Vídeos a Câmera fica entre as pastas, em ordem alfabética, antes dos arquivos", () => {
    const pins = pinnedCollections(`${root}/Movies`, root);
    const rows = withPins(
      [
        { name: "Instagram", isFolder: true },
        { name: "Aniversário.mp4", isFolder: false },
      ],
      pins,
    );
    expect(rows.map((row) => ("roots" in row ? row.label : row.name))).toEqual(["Câmera", "Instagram", "Aniversário.mp4"]);
  });

  test("o visualizador abre no arquivo tocado, mesmo quando o endereço chega escrito de outro jeito", () => {
    const uris = [`${root}/Pictures/A.jpg`, `${root}/Pictures/Foto%20da%20praia.jpg`, `${root}/Pictures/Z.jpg`];
    expect(indexOfAddress(uris, `${root}/Pictures/Foto da praia.jpg`)).toBe(1);
    expect(indexOfAddress(uris, `${root}/Pictures/Z.jpg`)).toBe(2);
    expect(indexOfAddress(uris, `${root}/Pictures/Outra.jpg`)).toBe(-1);
  });

  test("entre cópias iguais fica a mais antiga; entre fotos parecidas, a de maior resolução", () => {
    const file = (name: string, size: number, modified: number, pixels?: number) => ({ uri: `${root}/${name}`, name, isFolder: false, size, modified, pixels });
    const exact = { similar: false, items: [file("Boleto (1).pdf", 96, 200), file("Boleto.pdf", 96, 100)] };
    expect(exact.items[bestCopy(exact)]?.name).toBe("Boleto.pdf");
    expect(spareCopies(exact).map((item) => item.name)).toEqual(["Boleto (1).pdf"]);
    const alike = { similar: true, items: [file("a.jpg", 900, 100, 2_000_000), file("b.jpg", 800, 200, 12_000_000), file("c.jpg", 950, 300, 2_000_000)] };
    expect(alike.items[bestCopy(alike)]?.name).toBe("b.jpg");
    expect(spareCopies(alike).map((item) => item.name)).toEqual(["a.jpg", "c.jpg"]);
  });

  test("arquivos grandes e antigos: maior que 100 MB ou 500 MB, e sem alteração há tanto tempo", () => {
    const MB = 1024 * 1024;
    const now = 1_800_000_000_000;
    const day = 86_400_000;
    expect(isLargeAndOld({ size: 120 * MB, modified: now }, 100 * MB, 0, now)).toBe(true);
    expect(isLargeAndOld({ size: 120 * MB, modified: now }, 500 * MB, 0, now)).toBe(false);
    expect(isLargeAndOld({ size: 600 * MB, modified: now - 200 * day }, 500 * MB, 180, now)).toBe(true);
    expect(isLargeAndOld({ size: 600 * MB, modified: now - 30 * day }, 500 * MB, 180, now)).toBe(false);
    expect(isLargeAndOld({ size: 600 * MB, modified: null }, 500 * MB, 180, now)).toBe(false);
  });

  test("sobras: pastas vazias (só a de cima), temporários, nunca as pastas do próprio celular nem as dos aplicativos", () => {
    const tree: Record<string, [string, boolean, number][]> = {
      r: [["Android", true, 0], ["Music", true, 0], ["Viagem", true, 0], ["Download", true, 0]],
      "r/Android": [["vazia", true, 0]],
      "r/Android/vazia": [],
      "r/Music": [],
      "r/Viagem": [["Antigas", true, 0], ["temp", true, 0], ["foto.jpg", false, 10]],
      "r/Viagem/Antigas": [["Rascunhos", true, 0]],
      "r/Viagem/Antigas/Rascunhos": [],
      "r/Viagem/temp": [["a.bin", false, 7]],
      "r/Download": [["jogo.apk.crdownload", false, 5], ["nota.pdf", false, 3]],
    };
    const found = leftoversIn("r", (uri) => tree[uri]?.map(([name, isFolder, size]) => ({ uri: `${uri}/${name}`, name, isFolder, size })) ?? null);
    expect(found.map((item) => `${item.kind}:${item.uri}:${item.size}`).sort()).toEqual([
      "empty:r/Viagem/Antigas:0",
      "temp:r/Download/jogo.apk.crdownload:5",
      "temp:r/Viagem/temp:7",
    ]);
  });
});

describe("looking at what a cleaning tool found", () => {
  test("only photos and videos open in the viewer, with their size and date", () => {
    const found = [
      { uri: "file:///a/Foto.jpg", name: "Foto.jpg", isFolder: false, size: 10, modified: 5 },
      { uri: "file:///a/Filme.mp4", name: "Filme.mp4", isFolder: false, size: 20, modified: null },
      { uri: "file:///a/Conta.pdf", name: "Conta.pdf", isFolder: false, size: 30, modified: 7 },
      { uri: "file:///a/Fotos.jpg", name: "Fotos.jpg", isFolder: true, size: 0, modified: null },
    ];
    const shown = findingsToView(found);
    expect(shown.map((entry) => entry.name)).toEqual(["Foto.jpg", "Filme.mp4"]);
    expect(shown[0]?.details?.()).toEqual({ size: 10, modified: 5 });
    expect(shown[0]?.preview).toBe("file:///a/Foto.jpg");
  });
});

describe("measuring a folder again after a change", () => {
  const root = "file:///storage/emulated/0";
  const changes = [
    { version: 1, where: [`${root}/Download/Boleto%20dezembro.pdf`] },
    { version: 2, where: [`${root}/DCIM/Camera`] },
  ];

  test("a folder the change is inside, and every folder above it, is measured again", () => {
    expect(changedSince(changes, 0, 2, `${root}/Download`)).toBe(true);
    expect(changedSince(changes, 0, 2, root)).toBe(true);
    expect(changedSince(changes, 1, 2, `${root}/DCIM`)).toBe(true);
  });

  test("a folder far from the change keeps its figures", () => {
    expect(changedSince(changes, 0, 2, `${root}/Pictures`)).toBe(false);
    expect(changedSince(changes, 1, 2, `${root}/Download`)).toBe(false);
    expect(changedSince(changes, 2, 2, root)).toBe(false);
  });

  test("a folder inside what changed is measured again", () => {
    expect(changedSince(changes, 1, 2, `${root}/DCIM/Camera/Viagem`)).toBe(true);
  });

  test("the same address spelled with or without codes is the same folder", () => {
    expect(changedSince([{ version: 1, where: [`${root}/Meus arquivos/a.txt`] }], 0, 1, `${root}/Meus%20arquivos`)).toBe(true);
  });

  test("a change that names no address, or one no longer on record, measures everything again", () => {
    expect(changedSince([{ version: 1, where: null }], 0, 1, `${root}/Pictures`)).toBe(true);
    expect(changedSince(changes, 0, 3, `${root}/Pictures`)).toBe(true);
  });
});

describe("names on more than one line", () => {
  test("a long name may wrap after an underscore or an inner dot, never inside its extension", () => {
    expect(breakable("IMG_20261223_184502.jpg")).toBe("IMG_\u200B20261223_\u200B184502.jpg");
    expect(breakable("Jogo.apk.crdownload")).toBe("Jogo.\u200Bapk.crdownload");
    expect(breakable("Receita de bolo.txt")).toBe("Receita de bolo.txt");
  });
});
