import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (a) => readFileSync(new URL(`../${a}`, import.meta.url), "utf8");

test("aviso de nova versão empilhado, botões sem largura inteira", () => {
  const html = ler("index.html");
  const css = ler("styles.css");
  // Texto em cima ocupando a linha da caixa, botões embaixo lado a
  // lado só do tamanho do rótulo, caixa do tamanho do conteúdo.
  assert.match(css, /\.aviso-atualizacao\{display:grid;grid-template-columns:auto auto;justify-content:center;justify-items:center;width:max-content;max-width:calc\(100vw - 24px\)/);
  assert.match(css, /\.aviso-atualizacao \.aviso-texto\{grid-column:1\/-1/);
  assert.match(css, /\.aviso-atualizacao button\{width:auto;max-width:100%;white-space:nowrap/);
  assert.doesNotMatch(css, /\.aviso-atualizacao button\{[^}]*[^-]width:100%/);
  // Rótulos inteiros cabem empilhados, sem troca para texto curto.
  assert.doesNotMatch(css, /\.aviso-longo\{display:none\}/);
  assert.match(html, /Nova versão disponível\./);
  assert.match(html, />Atualizar agora</);
  // Preso no topo no fluxo, antes do rodapé: nunca cobre o rodapé.
  assert.match(css, /\.aviso-atualizacao\{position:sticky;top:calc\(8px \+ env\(safe-area-inset-top\)\)/);
  assert.doesNotMatch(css, /\.aviso-atualizacao\{position:fixed/);
  assert.ok(html.indexOf('id="aviso-atualizacao"') < html.indexOf('class="rodape"'));
  // Rolagem respeita a altura do aviso empilhado preso no topo.
  assert.match(css, /scroll-padding-top:calc\(128px \+ env\(safe-area-inset-top\)\)/);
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
