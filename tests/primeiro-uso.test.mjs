import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const inicio = app.indexOf("function telaPrimeiroUso()");
const fim = app.indexOf("// ---------- tela principal ----------");
const tela = app.slice(inicio, fim);

test("primeiro uso tem Pular em cada passo e pular tudo", () => {
  assert.match(tela, /id="pu-pular"/);
  assert.match(tela, />Pular<\/button>/);
  assert.match(tela, /id="pu-pular-tudo"/);
  assert.match(tela, /Pular tudo e ir para o calendário/);
});

test("primeiro uso não tem campo obrigatório", () => {
  assert.doesNotMatch(tela, /\brequired\b/);
});
