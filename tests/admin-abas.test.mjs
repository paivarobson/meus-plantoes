import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
test("admin em abas com busca e poucos por vez", () => {
  for (const aba of ["contas", "espera", "convites", "feedback"])
    assert.ok(app.includes(`"${aba}"`), aba);
  assert.ok(app.includes("data-aba-admin"));
  assert.ok(app.includes("data-mostrar-mais"));
  assert.ok(app.includes("limiteAdmin: { contas: 10"));
  assert.ok(app.includes("casaBusca"));
});
test("calendário padrão selecionável sem apagar conta", () => {
  assert.ok(app.includes("data-calendario-padrao"));
  assert.ok(app.includes("calendario-padrao-admin"));
  assert.ok(app.includes("abrirCalendarioPadraoSeHouver"));
  assert.ok(app.includes("Não apaga conta nem agenda"));
  assert.ok(app.includes('id="aj-visao-calendario"'));
  const trecho = app.slice(app.indexOf("data-calendario-padrao]"), app.indexOf("data-ver-agenda]"));
  assert.ok(!trecho.includes("deleteDoc"));
});
