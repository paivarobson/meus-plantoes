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
