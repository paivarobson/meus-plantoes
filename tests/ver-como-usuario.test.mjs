import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
test("ver como usuário: mesma tela do calendário, só leitura, sem valores", () => {
  assert.match(app, /Ver como usuário/);
  assert.match(app, /estado\.aba === "agenda-usuario" && estado\.ehAdmin\) renderCalendario\(alvo\)/);
  assert.match(app, /Vendo como/);
  assert.match(app, /somente leitura, sem valores/);
  assert.match(app, /btn-sair-ver-como/);
  // sem atalhos de valores/conta nem lançar escala no modo
  assert.match(app, /visao \? "" : `<div class="conta-row">/);
  assert.match(app, /abrirDiaSomenteLeitura/);
  // salvar travado no modo e taxas fora da cópia
  assert.match(app, /if \(estado\.modoVerComo\) \{ aviso\("Modo ver como usuário: somente leitura/);
  assert.ok(app.includes('chave.startsWith("taxa")'));
});
test("histórico: limite de 20 é do total, nas duas agendas", () => {
  const trecho = app.slice(app.indexOf("function gruposHistoricoLimitados"), app.indexOf("function historicoHtml"));
  assert.match(trecho, /restantes-=movimentacoes\.length/);
  assert.match(trecho, /if\(restantes<=0\) break/);
  // mesma função alimenta Conta e modo ver como usuário
  assert.ok((app.match(/gruposHistoricoLimitados\(/g) || []).length >= 3);
});
