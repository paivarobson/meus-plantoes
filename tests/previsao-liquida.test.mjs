import { test } from "node:test";
import assert from "node:assert/strict";
import { previsaoLiquida, DESCONTOS_DEMONSTRATIVO } from "../regras.js";
import { readFileSync } from "node:fs";

test("líquido: sem desconto configurado não inventa percentual", () => {
  const r = previsaoLiquida(100000, {});
  assert.equal(r.liquidoCentavos, null);
  assert.equal(r.configurado, false);
});
test("líquido: demonstrativo INSS 20 FC 0,5 FPDJ 1 fecha demonstrativo out/2026", () => {
  const r = previsaoLiquida(378096, { descontosFolha: DESCONTOS_DEMONSTRATIVO });
  assert.equal(r.totalDescontosCentavos, 80156);
  assert.equal(r.liquidoCentavos, 297940);
  assert.match(r.itens[0].base, /20% do bruto/); assert.match(r.itens[1].base, /saldo/);
});
test("líquido: fixo, inativo e inválido", () => {
  const r = previsaoLiquida(100000, { descontosFolha: [
    { nome: "Cota", tipo: "fixo", valorCentavos: 5000, ativo: true },
    { nome: "Off", tipo: "percentual", percentual: 50, ativo: false }] });
  assert.equal(r.liquidoCentavos, 95000);
  const inv = previsaoLiquida(100000, { descontosFolha: [{ nome: "X", tipo: "percentual", percentual: null, ativo: true }] });
  assert.equal(inv.liquidoCentavos, null); assert.ok(inv.erros.length);
});
test("tela mostra líquido, base e configuração", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /Valor líquido previsto/);
  assert.match(app, /Base: bruto previsto menos/);
  assert.match(app, /aj-desc-demonstrativo/);
  assert.match(app, /Nenhum percentual é aplicado sozinho/);
});

test("preenchimento pendente aplica na própria conta com auditoria de origem", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const regras = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  assert.match(app, /configuracoesPendentes/);
  assert.match(app, /sem sobrescrever/);
  assert.match(app, /origem: String\(pendente\.origem/);
  assert.match(regras, /match \/configuracoesPendentes\/\{uid\}/);
  assert.match(regras, /allow create, update: if ehAdmin\(\)/);
});
