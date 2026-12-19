import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), "utf8");

test("botão flutuante voltar ao topo aparece só depois de rolar", () => {
  const html = ler("index.html");
  const app = ler("app.js");
  const css = ler("styles.css");
  assert.match(html, /id="btn-voltar-topo"[^>]*aria-label="Voltar ao topo"[^>]*hidden>↑<\/button>/);
  assert.match(app, /btnVoltarTopo\.hidden = window\.scrollY <= 600;/);
  assert.match(app, /window\.addEventListener\("scroll", atualizarVoltarTopo, \{ passive: true \}\);/);
  assert.match(app, /window\.scrollTo\(\{ top: 0,/);
  assert.match(css, /\.voltar-topo\{position:fixed;[^}]*width:44px;height:44px;/);
  assert.match(css, /\.voltar-topo\[hidden\]\{display:none\}/);
});
