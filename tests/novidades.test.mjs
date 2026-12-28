import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NOVIDADES, temNovidadeNaoVista } from "../novidades.js";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const versao = app.match(/const VERSAO = "([^"]+)"/)[1];
test("novidade da versão atual nasce junto da publicação", () => {
  assert.equal(NOVIDADES[0].versao, versao);
  assert.ok(NOVIDADES.every((n) => n.itens.length && n.data));
});
test("marca de não vista", () => {
  assert.equal(temNovidadeNaoVista(versao, null), true);
  assert.equal(temNovidadeNaoVista(versao, versao), false);
});
test("botão Novidades no rodapé ligado", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="btn-novidades"/);
  assert.match(app, /abrirNovidades/);
});
