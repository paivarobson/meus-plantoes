import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

test("abrir folha/dia não foca campo nenhum, combo não abre sozinho", () => {
  const fn = app.match(/function abrirFolha[\s\S]*?\n}/)[0];
  assert.doesNotMatch(fn, /querySelector\("input,select,textarea,button"\)/);
  assert.match(fn, /folha\.focus\?\.\(\{ preventScroll: true \}\)/);
});

test("nenhuma tela foca campo ao abrir, foco só ao tocar", () => {
  assert.doesNotMatch(app, /autofocus/);
  assert.doesNotMatch(app, /campoFeedback\.focus/);
  assert.doesNotMatch(app, /campo-nome-conta"\)\?\.focus/);
  // Focos restantes são legítimos: Tab na folha, botão Hoje tocado
  // buscas enquanto digita, histórico e Escape do menu do perfil.
  const focos = app.match(/\.focus\(/g) || [];
  assert.equal(focos.length, 8); // inclui refocarSemRolar e foco de volta ao Mostrar mais das Novidades após toque
});
