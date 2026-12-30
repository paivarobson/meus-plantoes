import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NOVIDADES, temNovidadeNaoVista, listarNovidades, paginarNovidades } from "../novidades.js";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const versao = app.match(/const VERSAO = "([^"]+)"/)[1];
test("versão atual nasce junto: item de usuário ou só interna", () => {
  assert.equal(NOVIDADES[0].versao, versao);
  // Só interna: sem item de usuário, registro completo no changelog
  // interno; de usuário: pelo menos um item em linguagem simples.
  if (NOVIDADES[0].interna || NOVIDADES[0].somenteAdmin) assert.equal(NOVIDADES[0].melhorias.length + NOVIDADES[0].correcoes.length, 0);
  else assert.ok(NOVIDADES[0].melhorias.length + NOVIDADES[0].correcoes.length);
});
test("formato separado em Melhorias e Correções, retroativo desde 18/12", () => {
  for (const n of NOVIDADES) {
    assert.ok(n.data, n.versao);
    assert.ok(Array.isArray(n.melhorias), n.versao);
    assert.ok(Array.isArray(n.correcoes), n.versao);
    assert.equal(n.itens, undefined, n.versao);
    const todos = [...n.melhorias, ...n.correcoes];
    if (n.interna || n.somenteAdmin) assert.equal(todos.length, 0, n.versao);
    else assert.ok(todos.length, n.versao);
    for (const item of todos) {
      assert.equal(typeof item, "string");
      assert.ok(item.trim().length > 10, item);
      assert.doesNotMatch(item, /^Correção:/);
      // Só item de usuário, linguagem simples, sem jargão interno.
      assert.doesNotMatch(item, /firestore|commit|deploy|cache|service worker|snapshot|backend|frontend|changelog/i);
    }
  }
  const datas = new Set(NOVIDADES.map((n) => n.data));
  for (const d of ["18/12/2026", "19/12/2026", "26/12/2026", "28/12/2026"]) assert.ok(datas.has(d), d);
  assert.ok(NOVIDADES.some((n) => n.melhorias.length));
  assert.ok(NOVIDADES.some((n) => n.correcoes.length));
});
test("tela mostra os títulos Melhorias e Correções só quando há item", () => {
  assert.match(app, /<h5>Melhorias<\/h5>/);
  assert.match(app, /<h5>Correções<\/h5>/);
  assert.match(app, /v\.melhorias\.length/);
  assert.match(app, /v\.correcoes\.length/);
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
  assert.match(app, /import \{ NOVIDADES, temNovidadeNaoVista, listarNovidades, paginarNovidades, versaoExibidaRegistrada, mesclarNovidades \} from "\.\/novidades\.js";/);
});
test("botão voltar ao topo dentro de Novidades aparece após rolar e volta suave", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(app, /id="btn-voltar-topo-novidades"[^>]*aria-label="Voltar ao topo das Novidades"[^>]*hidden>↑<\/button>/);
  assert.match(app, /botao\.hidden = e\.currentTarget\.scrollTop <= 600;/);
  assert.match(app, /folhaNovidades\.scrollTo\(\{ top: 0, behavior: reduzirMovimento \? "auto" : "smooth" \}\);/);
  assert.match(css, /\.voltar-topo-novidades\{position:sticky;bottom:12px;[^}]*width:44px;height:44px;/);
  assert.match(css, /\.voltar-topo-novidades\[hidden\]\{display:none\}/);
});

test("novidades em lista direta de versões, sem agrupar por data (D110)", () => {
  const versoes = listarNovidades(NOVIDADES);
  assert.equal(versoes[0].versao, NOVIDADES.find((n) => !n.interna && !n.somenteAdmin).versao);
  const total = (campo) => NOVIDADES.reduce((a, n) => a + n[campo].length, 0);
  const itens = (campo) => versoes.reduce((a, v) => a + v[campo].length, 0);
  assert.equal(itens("melhorias"), total("melhorias"));
  assert.equal(itens("correcoes"), total("correcoes"));
  for (const v of versoes) {
    assert.ok(v.versao && v.data && Array.isArray(v.melhorias) && Array.isArray(v.correcoes));
    for (const i of [...v.melhorias, ...v.correcoes]) assert.ok(i.length > 10);
  }
  // Tela: lista direta, sem details por data; data no cabeçalho da versão.
  assert.match(app, /pagina\.versoes\.map\(\(v\)/);
  assert.doesNotMatch(app, /novidade-dia/);
  assert.match(app, /<div class="novidade-versao"><h4>Versão \$\{esc\(v\.exibida\)\} <span class="novidade-data">\$\{esc\(v\.data\)\}<\/span><\/h4>/);
  assert.match(app, /<h5>Melhorias<\/h5>/);
  assert.match(app, /<h5>Correções<\/h5>/);
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /\.novidade-dia/);
});

test("versão só interna não aparece nem acende pontinho, sequência mantida", () => {
  const sinteticas = [
    { versao: "1.0.20261228.1200.3", data: "28/12/2026", interna: true, melhorias: [], correcoes: [] },
    { versao: "1.0.20261228.1100.2", data: "28/12/2026", melhorias: ["Melhoria simples para quem usa."], correcoes: [] },
    { versao: "1.0.20261228.1000.1", data: "28/12/2026", melhorias: [], correcoes: ["Correção simples para quem usa."] },
  ];
  assert.deepEqual(listarNovidades(sinteticas).map((v) => v.exibida), ["1.0.20261228.2", "1.0.20261228.1"]);
  assert.equal(temNovidadeNaoVista(versao, NOVIDADES.find((n) => !n.interna && !n.somenteAdmin).versao), false);
});

test("paginação: 20 versões por vez no total, lista direta", () => {
  const pagina = paginarNovidades(NOVIDADES, 20);
  assert.equal(pagina.versoesVisiveis, 20);
  assert.equal(pagina.temMais, true);
  assert.ok(pagina.totalVersoes > 20);
  const todas = listarNovidades(NOVIDADES).map((v) => v.versao);
  assert.deepEqual(pagina.versoes.map((v) => v.versao), todas.slice(0, 20));
  const segunda = paginarNovidades(NOVIDADES, 40);
  assert.equal(segunda.versoesVisiveis, Math.min(40, pagina.totalVersoes));
  assert.deepEqual(segunda.versoes.map((v) => v.versao), todas.slice(0, 40));
  const tudo = paginarNovidades(NOVIDADES, pagina.totalVersoes);
  assert.equal(tudo.temMais, false);
  assert.equal(tudo.versoesVisiveis, pagina.totalVersoes);
  // Tela: limite inicial de 20 e botão Mostrar mais único.
  assert.match(app, /let limiteNovidades = POR_PAGINA;/);
  assert.match(app, /paginarNovidades\(novidades, limiteNovidades\)/);
  assert.match(app, /botaoMostrarMais\(\{ id: "btn-mais-novidades", mostrar: pagina\.temMais \}\)/);
  assert.match(app, /limiteNovidades \+= POR_PAGINA;/);
  assert.doesNotMatch(app, /diasAbertos/);
});
