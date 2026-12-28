import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), "utf8");

test("botão Hoje visível no calendário volta para o mês atual e mantém o seletor", () => {
  const app = ler("app.js");
  assert.match(app, /id="mes-anterior"[^>]*>‹<\/button>\s+<button class="hoje-btn" id="btn-hoje" type="button">Hoje<\/button>\s+<button class="seta" id="mes-seguinte"/);
  assert.match(app, /getElementById\("btn-hoje"\)[\s\S]*?setMes\(mesDe\(hoje\(\)\)\); render\(\);[\s\S]*?scrollIntoView/);
  assert.match(app, /getElementById\("mes-titulo"\)\.addEventListener\("click", \(\) => abrirIrParaMes\(undefined, mes, setMes\)\);/);
  assert.doesNotMatch(app, /addEventListener\("click", abrirIrParaMes\)/);
  assert.match(app, /Number\.isInteger\(anoRascunho\)/);
});
