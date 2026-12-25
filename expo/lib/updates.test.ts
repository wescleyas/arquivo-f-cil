import { describe, expect, test } from "bun:test";

import { isNewer, readRelease, shouldNotify } from "./updates";

describe("aviso de versão nova", () => {
  test("só uma versão maior que a instalada é nova", () => {
    expect(isNewer("1.2.0", "1.1.0")).toBe(true);
    expect(isNewer("v1.10.0", "1.9.3")).toBe(true);
    expect(isNewer("1.1.0", "1.1.0")).toBe(false);
    expect(isNewer("1.0.9", "1.1.0")).toBe(false);
    expect(isNewer("beta", "1.1.0")).toBe(false);
  });

  test("o endereço de instalação é sempre o mesmo, qualquer que seja a versão", () => {
    const release = readRelease(
      { tag_name: "v1.2.0", body: "## Novidades\n- Visualizador de fotos\n- Mais rápido", assets: [{ name: "arquivo-facil.apk" }] },
      "alvaro/arquivo-facil",
    );
    expect(release).toEqual({
      version: "1.2.0",
      notes: "Novidades",
      url: "https://github.com/alvaro/arquivo-facil/releases/latest/download/arquivo-facil.apk",
    });
  });

  test("rascunhos e respostas que não são uma versão não geram aviso", () => {
    expect(readRelease({ tag_name: "1.3.0", draft: true }, "a/b")).toBeNull();
    expect(readRelease({ message: "Not Found" }, "a/b")).toBeNull();
  });

  test("Depois esconde o aviso até a versão seguinte", () => {
    const release = { version: "1.2.0", notes: "", url: "https://example.com" };
    expect(shouldNotify(release, "1.1.0", null)).toBe(true);
    expect(shouldNotify(release, "1.1.0", "1.2.0")).toBe(false);
    expect(shouldNotify({ ...release, version: "1.3.0" }, "1.1.0", "1.2.0")).toBe(true);
    expect(shouldNotify(release, "1.2.0", null)).toBe(false);
  });
});
