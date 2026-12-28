import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
test("ver como usuário fiel: todas as funções simuladas, sem persistência", () => {
  assert.match(app, /Ver como usuário/);
  assert.match(app, /simulação fiel, sem valores: todas as funções funcionam na cópia e nada é salvo/);
  assert.match(app, /btn-sair-ver-como/);
  // Mesma tela: lançar escala, atalhos Valores/Conta e detalhe com ações.
  assert.match(app, /id="btn-lancar-escala"/);
  assert.match(app, /id="btn-valores-atalho"/);
  assert.match(app, /id="btn-conta"/);
  assert.doesNotMatch(app, /abrirDiaSomenteLeitura/);
  assert.match(app, /abrirDia\(b\.dataset\.dia\)/);
  // Cópia em memória, salvar simulado sem gravar, sair descarta.
  assert.match(app, /const copia = JSON\.parse\(JSON\.stringify/);
  assert.match(app, /dadosAdmin: estado\.dados/);
  assert.match(app, /if \(estado\.modoVerComo\) return Promise\.resolve\(true\);/);
  assert.match(app, /estado\.dados = visao\?\.dadosAdmin/);
  assert.match(app, /Simulação encerrada: nada foi salvo/);
  // Nada sai na simulação: feedback, exportação, Drive, foto e nome locais.
  assert.match(app, /Feedback simulado: nada foi enviado/);
  assert.match(app, /Exportação simulada: nenhum arquivo foi gerado/);
  assert.match(app, /Drive simulado: nada foi conectado/);
  assert.match(app, /Backup simulado: nada foi enviado/);
  // Taxas e janela fora da cópia: sem valores reais.
  assert.ok(app.includes('chave.startsWith("taxa")'));
  assert.ok(app.includes('chave.startsWith("janela")'));
  // Snapshot da conta do administrador não sobrescreve a cópia.
  assert.match(app, /estado\.modoVerComo\.dadosAdmin = novo/);
});
test("histórico: limite de 20 é do total, nas duas agendas", () => {
  const trecho = app.slice(app.indexOf("function gruposHistoricoLimitados"), app.indexOf("function historicoHtml"));
  assert.match(trecho, /restantes-=movimentacoes\.length/);
  assert.match(trecho, /if\(restantes<=0\) break/);
  assert.ok((app.match(/gruposHistoricoLimitados\(/g) || []).length >= 2);
});

test("valores ocultos na visualização não parecem falta de taxa", () => {
  const trecho = app.slice(app.indexOf("function renderValores"), app.indexOf("// ---------- ajustes ----------"));
  assert.match(trecho, /const valoresOcultos = !!estado\.modoVerComo/);
  assert.match(trecho, /Valores ocultos nesta visualização de propósito/);
  assert.match(trecho, /Não é falta de taxa nem cadastro incompleto/);
  assert.match(trecho, /valoresOcultos \? "oculto"/);
});
