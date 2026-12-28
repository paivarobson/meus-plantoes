import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { POR_PAGINA, ADMIN_POR_PAGINA, fmtDataCurta, campoBusca, botaoMostrarMais, itemClicavel } from "../componentes.js";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

test("componentes únicos: mudar um lugar muda todos (D67)", () => {
  assert.equal(POR_PAGINA, 20);
  assert.equal(ADMIN_POR_PAGINA, 10);
  assert.equal(fmtDataCurta("2026-12-28"), "28/12/2026");
  assert.match(campoBusca({ id: "x", rotulo: "Buscar", valor: "a" }), /type="search" id="x"/);
  assert.match(botaoMostrarMais({ id: "y" }), /class="botao mostrar-mais"[^>]*>Mostrar mais</);
  assert.equal(botaoMostrarMais({ mostrar: false }), "");
  assert.match(itemClicavel({ titulo: "Valores", atributos: 'data-ir="valores"' }), /item-clicavel/);
  // Nenhuma tela monta o padrão à mão fora de componentes.js.
  assert.doesNotMatch(app, /Mostrar mais<\/button>/);
  assert.doesNotMatch(app, /type="search"/);
  assert.doesNotMatch(app, /function fmtData|function esc\(|hist-mais/);
  assert.match(app, /from "\.\/componentes\.js"/);
  assert.match(css, /\.mostrar-mais\{/);
  assert.doesNotMatch(css, /hist-mais/);
  assert.match(sw, /"componentes\.js"/); // offline precarrega o componente
});
