import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), "utf8");

test("botão Hoje visível no calendário volta para o mês atual e mantém o seletor", () => {
  const app = ler("app.js");
  assert.match(app, /<button class="hoje-btn" id="btn-hoje" type="button">Hoje<\/button>/);
  assert.match(app, /getElementById\("btn-hoje"\)\.addEventListener\("click", \(\) => \{\s+estado\.mes = mesDe\(hoje\(\)\); render\(\);\s+\}\);/);
  assert.match(app, /getElementById\("mes-titulo"\)\.addEventListener\("click", abrirIrParaMes\);/);
});
