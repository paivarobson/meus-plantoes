import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NOVIDADES, temNovidadeNaoVista, agruparNovidadesPorData } from "../novidades.js";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const versao = app.match(/const VERSAO = "([^"]+)"/)[1];
test("novidade da versão atual nasce junto da publicação", () => {
  assert.equal(NOVIDADES[0].versao, versao);
});
test("formato separado em Melhorias e Correções, retroativo desde 18/12", () => {
  for (const n of NOVIDADES) {
    assert.ok(n.data, n.versao);
    assert.ok(Array.isArray(n.melhorias), n.versao);
    assert.ok(Array.isArray(n.correcoes), n.versao);
    assert.equal(n.itens, undefined, n.versao);
    const todos = [...n.melhorias, ...n.correcoes];
    assert.ok(todos.length, n.versao);
    for (const item of todos) {
      assert.equal(typeof item, "string");
      assert.ok(item.trim().length > 10, item);
      assert.doesNotMatch(item, /^Correção:/);
    }
  }
  const datas = new Set(NOVIDADES.map((n) => n.data));
  for (const d of ["18/12/2026", "19/12/2026", "26/12/2026", "28/12/2026"]) assert.ok(datas.has(d), d);
  assert.ok(NOVIDADES.some((n) => n.melhorias.length));
  assert.ok(NOVIDADES.some((n) => n.correcoes.length));
});
test("tela mostra os títulos Melhorias e Correções só quando há item", () => {
  assert.match(app, /<h4>Melhorias<\/h4>/);
  assert.match(app, /<h4>Correções<\/h4>/);
  assert.match(app, /dia\.melhorias\.length/);
  assert.match(app, /dia\.correcoes\.length/);
});
test("marca de não vista", () => {
  assert.equal(temNovidadeNaoVista(versao, null), true);
  assert.equal(temNovidadeNaoVista(versao, versao), false);
});
test("botão Novidades no rodapé ligado", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="btn-novidades"/);
  assert.match(app, /abrirNovidades/);
  // Sem este import o módulo morre antes de iniciar a conta e a tela
  // fica presa em Carregando (defeito da 1.12.20261228.1037).
  assert.match(app, /import \{ NOVIDADES, temNovidadeNaoVista, agruparNovidadesPorData \} from "\.\/novidades\.js";/);
});
test("botão voltar ao topo dentro de Novidades aparece após rolar e volta suave", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(app, /id="btn-voltar-topo-novidades"[^>]*aria-label="Voltar ao topo das Novidades"[^>]*hidden>↑<\/button>/);
  assert.match(app, /botao\.hidden = e\.currentTarget\.scrollTop <= 600;/);
  assert.match(app, /folhaNovidades\.scrollTo\(\{ top: 0, behavior: reduzirMovimento \? "auto" : "smooth" \}\);/);
  assert.match(css, /\.voltar-topo-novidades\{position:sticky;bottom:12px;[^}]*width:44px;height:44px;/);
  assert.match(css, /\.voltar-topo-novidades\[hidden\]\{display:none\}/);
});

test("novidades agrupadas por data, recolhível, Melhorias e Correções separadas no dia", () => {
  const dias = agruparNovidadesPorData(NOVIDADES);
  const datas = dias.map((d) => d.data);
  assert.equal(new Set(datas).size, datas.length, "uma seção por data");
  assert.equal(datas[0], NOVIDADES[0].data);
  const total = (campo) => NOVIDADES.reduce((a, n) => a + n[campo].length, 0);
  const itens = (campo) => dias.reduce((a, d) => a + d[campo].reduce((b, g) => b + g.itens.length, 0), 0);
  assert.equal(itens("melhorias"), total("melhorias"));
  assert.equal(itens("correcoes"), total("correcoes"));
  // Versão mantida dentro de Melhorias e Correções, como grupo.
  for (const d of dias) for (const g of [...d.melhorias, ...d.correcoes]) {
    assert.ok(g.versao && g.itens.length);
    for (const i of g.itens) assert.ok(i.length > 10);
  }
  // Tela: details por data, primeira aberta, summary com a data.
  assert.match(app, /agruparNovidadesPorData\(NOVIDADES\)\.map\(\(dia, indice\)/);
  assert.match(app, /<details class="novidade-dia" \$\{indice === 0 \? "open" : ""\}>/);
  assert.match(app, /<summary>\$\{esc\(dia\.data\)\}<\/summary>/);
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.novidade-dia summary\{[^}]*min-height:44px/);
  assert.match(app, /<div class="novidade-versao"><h5>Versão \$\{esc\(g\.versao\)\}<\/h5>/);
});
