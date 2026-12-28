import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (a) => readFileSync(new URL(`../${a}`, import.meta.url), "utf8");

test("aviso de nova versão em uma linha, sem quebrar nem cobrir", () => {
  const html = ler("index.html");
  const css = ler("styles.css");
  // Grade de uma linha: texto curto no celular estreito, botões sem quebra.
  assert.match(css, /\.aviso-atualizacao\{display:grid;grid-template-columns:minmax\(0,1fr\) auto auto;flex-wrap:nowrap/);
  assert.match(css, /\.aviso-atualizacao button\{white-space:nowrap/);
  assert.ok(css.includes(".aviso-longo{display:none}"));
  assert.match(html, /class="aviso-curto">Nova versão</);
  assert.match(html, /class="aviso-curto">Atualizar</);
  // Rolagem respeita a altura do aviso preso no topo.
  assert.match(css, /scroll-padding-top:calc\(76px \+ env\(safe-area-inset-top\)\)/);
});

test("cabeçalhos e botões em celular estreito, comum, tablet e web", () => {
  const css = ler("styles.css");
  // 320px: mês em linha própria, controles abaixo, visão embaixo.
  assert.ok(css.includes('grid-template-areas:"mes mes mes" "anterior hoje seguinte" "visao visao visao"'));
  // Abas da administração em grade, sem vazar.
  assert.match(css, /\.abas\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)\}/);
  // Botões lado a lado empilham quando não cabem.
  assert.match(css, /\.linha-botoes \.botao\{flex:1 1 150px;min-width:0\}/);
  // Rótulo do dia sem quebrar no meio da palavra.
  assert.match(css, /\.dia \.rotulo\{white-space:nowrap/);
  // Tablet e web com coluna mais larga, sem esticar sem limite.
  assert.ok(css.includes("@media (min-width:768px)")); assert.ok(css.includes("max-width:640px"));
  assert.ok(css.includes("@media (min-width:1200px)")); assert.ok(css.includes("max-width:720px"));
});
