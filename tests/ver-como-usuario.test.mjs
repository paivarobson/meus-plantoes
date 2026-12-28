import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
test("ver como usuário fiel: todas as funções simuladas, sem persistência", () => {
  assert.match(app, /Ver como usuário/);
  assert.match(app, /simulação fiel completa, inclusive Valores como ela vê: todas as funções funcionam na cópia e nada é salvo/);
  assert.match(app, /btn-sair-ver-como/);
  // Mesma tela: lançar escala, atalhos Valores/Conta e detalhe com ações.
  assert.match(app, /id="btn-lancar-escala"/);
  assert.doesNotMatch(app, /id="btn-valores-atalho"/);
  assert.doesNotMatch(app, /id="btn-conta"/);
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
  // Valores reais na cópia completa, só neste modo do administrador:
  // taxas e janela entram, nada é retirado nem ocultado (D74).
  assert.match(app, /ajustesCompletos/);
  assert.ok(!app.includes('delete ajustesLimpos'));
  assert.match(app, /if \(!estado\.ehAdmin\) return;/);
  // Snapshot da conta do administrador não sobrescreve a cópia.
  assert.match(app, /estado\.modoVerComo\.dadosAdmin = novo/);
});
test("histórico: limite de 20 é do total, nas duas agendas", () => {
  const trecho = app.slice(app.indexOf("function gruposHistoricoLimitados"), app.indexOf("function historicoHtml"));
  assert.match(trecho, /restantes-=movimentacoes\.length/);
  assert.match(trecho, /if\(restantes<=0\) break/);
  assert.ok((app.match(/gruposHistoricoLimitados\(/g) || []).length >= 2);
});

test("Valores reais na visualização fiel, sem oculto", () => {
  const trecho = app.slice(app.indexOf("function renderValores"), app.indexOf("// ---------- ajustes ----------"));
  assert.ok(!trecho.includes("valoresOcultos"));
  assert.ok(!trecho.includes('"oculto"'));
  assert.match(trecho, /formatarReais\(prev\.totalCentavos\)/);
  assert.match(trecho, /formatarReais\(c\.valorCentavos\)/);
  // Falta real de valor da hora continua avisada como ela veria.
  assert.match(trecho, /Falta valor da hora nos Ajustes/);
});
