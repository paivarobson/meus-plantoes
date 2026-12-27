// Ambiente de testes dedicado (D42): usuária e administradora de
// teste, trava contra credencial oficial, credencial fora do Git.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const roteiro = readFileSync(new URL("../tools/testador-roteiro.mjs", import.meta.url), "utf8");

test("testador exige e-mail dedicado de teste", () => {
  assert.match(roteiro, /exigirEmailDeTeste/);
  assert.match(roteiro, /includes\("teste"\)/);
  assert.match(roteiro, /recusando usar credencial oficial em teste/);
});

test("testador usa usuária e administradora de teste", () => {
  assert.match(roteiro, /creds\.usuaria/);
  assert.match(roteiro, /creds\.admin/);
  assert.match(roteiro, /admin de teste lê agenda da usuária de teste/);
  assert.match(roteiro, /admin de teste não escreve na agenda alheia/);
});

test("credencial fica fora do Git, arquivo local 600", () => {
  assert.match(roteiro, /\.config\/meus-plantoes\/testador\.json/);
  assert.match(roteiro, /permissão 600/);
  assert.doesNotMatch(roteiro, /senha:\s*"/);
});
