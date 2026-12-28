import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8") + readFileSync(new URL("../componentes.js", import.meta.url), "utf8");
test("admin em abas com busca e poucos por vez", () => {
  for (const aba of ["contas", "espera", "convites", "feedback"])
    assert.ok(app.includes(`"${aba}"`), aba);
  assert.ok(app.includes("data-aba-admin"));
  assert.ok(app.includes("data-mostrar-mais"));
  assert.ok(app.includes("ADMIN_POR_PAGINA"));
  assert.ok(app.includes("casaBusca"));
});
test("calendário padrão selecionável sem apagar conta", () => {
  assert.ok(app.includes("data-calendario-padrao"));
  assert.ok(app.includes("calendario-padrao-admin"));
  assert.ok(app.includes("abrirCalendarioPadraoSeHouver"));
  assert.ok(!app.includes("Não apaga conta nem agenda"));
  assert.ok(app.includes('id="aj-visao-calendario"'));
  const trecho = app.slice(app.indexOf("data-calendario-padrao]"), app.indexOf("data-ver-agenda]"));
  assert.ok(!trecho.includes("deleteDoc"));
});

test("aba mostra só o conteúdo dela e vazia avisa honesto", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.ok(css.includes("[hidden]{display:none!important}"));
  for (const msg of ["Ninguém aguardando.", "Nenhum feedback ainda.", "Nenhuma conta ainda.", "Nenhum convite ativo ainda."])
    assert.ok(app.includes(msg), msg);
  assert.ok(app.includes("com essa busca"));
});
test("calendário padrão vale ao abrir e ao voltar", () => {
  assert.ok(app.includes("await abrirCalendarioPadraoSeHouver();"));
  assert.ok(app.includes("abrirCalendarioPadraoSeHouver(true)"));
  // Só marca aberto depois de abrir de verdade, para poder tentar de novo.
  const trecho = app.slice(app.indexOf("async function abrirCalendarioPadraoSeHouver"), app.indexOf("async function renderAdministracao"));
  assert.ok(trecho.indexOf("await abrirAgendaUsuario") < trecho.indexOf("calendarioPadraoAberto = true"));
});

test("auditoria e histórico em seções que abrem e fecham", () => {
  assert.ok(app.includes('<summary>Auditoria</summary>'));
  assert.ok(app.includes('estado.resultadoAuditoria || estado.buscaAuditoria ? "open"'));
  assert.ok(app.includes("Nenhuma movimentação ainda."));
  assert.ok(app.includes("Nenhum evento ainda."));
});
