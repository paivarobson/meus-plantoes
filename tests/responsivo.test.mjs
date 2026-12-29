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

test("iPhone 15 Pro: projetar mês futuro sem quebra feia e revisão geral", () => {
  const app = ler("app.js");
  const css = ler("styles.css");
  assert.match(app, /interruptor-texto"><span>Projetar mês futuro sem escala<\/span><small>Trabalha 1, folga 2<\/small>/);
  assert.doesNotMatch(app, /Projetar mês futuro sem escala \(trabalha/);
  assert.match(css, /\.interruptor\{display:grid;grid-template-columns:minmax\(0,1fr\) auto/);
  assert.match(css, /\.interruptor-texto\{min-width:0;display:flex;flex-direction:column/);
  assert.match(css, /p,label,button,span,strong,small,td,th\{overflow-wrap:break-word\}/);
  assert.match(css, /\.linha-botoes\{flex-wrap:wrap\}/);
  assert.match(css, /\.legenda>span\{white-space:nowrap;flex:none\}/);
  assert.match(css, /\.menu-perfil\{width:min\(300px,calc\(100vw - 24px\)\);max-height:calc\(100dvh - 96px\)/);
  assert.match(css, /\.dia-selo\{max-width:48%/);
  assert.match(css, /\.dia-campos\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
});

test("larguras 320, 393, 768 e 1280 sem quebra nos blocos principais", () => {
  const css = ler("styles.css");
  assert.match(css, /@media \(max-width:420px\)\{[\s\S]*\.dia-campos\{grid-template-columns:minmax\(0,1fr\)\}/);
  assert.match(css, /@media \(max-width:360px\)\{[\s\S]*\.grade\{gap:3px\}[\s\S]*\.dia \.rotulo\{font-size:7\.5px/);
  assert.match(css, /\.rodape-autoria\{white-space:nowrap\}/);
  assert.match(css, /\.menu-perfil\{width:min\(300px,calc\(100vw - 16px\)\)\}/);
  assert.match(css, /table\.valores th:nth-child\(1\)[^{]*\{width:46%\}/);
  assert.ok(css.includes("@media (min-width:768px)"));
  assert.ok(css.includes("@media (min-width:1200px)"));
});

test("Extra cedido inteiro no calendário e lista, legenda só Extra", () => {
  const app = ler("app.js");
  const css = ler("styles.css");
  assert.match(app, /rotulo === "Extra · cedido"/);
  assert.match(app, /rotulo-duplo"><span>Extra<\/span><span class="rotulo-sub">cedido<\/span>/);
  assert.doesNotMatch(app, /amostra extra"><\/i>Extra cedido/);
  assert.equal((app.match(/amostra extra/g)||[]).length,1);
  assert.match(css, /\.dia \.rotulo-duplo\{display:flex;flex-direction:column/);
  assert.match(css, /\.tempo-dia \.detalhe\{display:flex;flex-direction:column/);
});
