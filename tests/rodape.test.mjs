import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), "utf8");

test("rodapé discreto aparece em todas as telas com autoria e versão atual", () => {
  const index = ler("index.html");
  const app = ler("app.js");
  const pacote = JSON.parse(ler("package.json"));
  const versao = app.match(/const VERSAO = "([^"]+)";/)?.[1];

  assert.ok(versao);
  assert.equal(pacote.version, versao);
  assert.match(index, /Desenvolvido por Robson Paiva · versão <span id="versao-app">/);
  assert.doesNotMatch(index, /Feito por Robson Paiva/);
  assert.match(index, /btn-novidades/);
  assert.match(index, /btn-feedback/);
  assert.ok(index.indexOf("</main>") < index.indexOf('<footer class="rodape">'));
  assert.match(app, /document\.getElementById\("versao-app"\)\.textContent = versaoExibidaRegistrada\(VERSAO\);/);
});

test("rodapé em duas linhas limpas, sem quebra estranha no celular (D99)", () => {
  const index = ler("index.html");
  const css = ler("styles.css");
  // Autoria e versão numa linha, links em outra, sem ponto solto.
  assert.match(index, /<span class="rodape-autoria">Desenvolvido por Robson Paiva · versão <span id="versao-app"><\/span><\/span>/);
  assert.match(index, /<span class="rodape-links">/);
  assert.doesNotMatch(index, /versao-app"><\/span> ·/);
  assert.match(css, /\.rodape\{display:flex;flex-direction:column;align-items:center/);
  assert.match(css, /\.rodape-links\{display:inline-flex;align-items:center;justify-content:center/);
  assert.match(css, /\.rodape-links \.rodape-feedback\{min-height:44px/);
});
