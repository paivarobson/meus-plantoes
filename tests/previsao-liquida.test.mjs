import { test } from "node:test";
import assert from "node:assert/strict";
import { previsaoLiquida } from "../regras.js";
import { readFileSync } from "node:fs";

test("líquido: sem desconto configurado não inventa percentual", () => {
  const r = previsaoLiquida(100000, {});
  assert.equal(r.liquidoCentavos, null);
  assert.equal(r.configurado, false);
});
test("líquido: percentuais fictícios sobre bruto e saldo", () => {
  const r = previsaoLiquida(100000, { descontosFolha: [
    { nome: "Desconto A", tipo: "percentual", percentual: 10, baseCalculo: "bruto", ativo: true },
    { nome: "Desconto B", tipo: "percentual", percentual: 5, baseCalculo: "apos_primeiro", ativo: true }] });
  assert.equal(r.totalDescontosCentavos, 14500);
  assert.equal(r.liquidoCentavos, 85500);
  assert.match(r.itens[0].base, /10% do bruto/); assert.match(r.itens[1].base, /saldo/);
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

test("líquido: nome antigo saldo vale saldo após primeiro, arredonda por item", () => {
  const r = previsaoLiquida(123456, { descontosFolha: [
    { nome: "A", tipo: "percentual", percentual: 10, baseCalculo: "bruto", ativo: true },
    { nome: "B", tipo: "percentual", percentual: 2.5, baseCalculo: "saldo", ativo: true },
    { nome: "C", tipo: "percentual", percentual: 5, baseCalculo: "apos_primeiro", ativo: true }] });
  assert.deepEqual(r.itens.map((i) => i.valorCentavos), [12346, 2778, 5556]);
  assert.equal(r.liquidoCentavos, 102776);
  assert.match(r.itens[1].base, /saldo após o primeiro/);
});
test("líquido: saldo sem desconto anterior não inventa base", () => {
  const r = previsaoLiquida(100000, { descontosFolha: [
    { nome: "B", tipo: "percentual", percentual: 5, baseCalculo: "saldo", ativo: true }] });
  assert.equal(r.liquidoCentavos, null); assert.ok(r.erros.length);
});
