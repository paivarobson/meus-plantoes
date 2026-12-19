import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Regressão: convidada usou o código e não funcionou, sem mensagem
// clara. O resgate precisa normalizar hífens/caixa, exigir e-mail
// confirmado com token renovado, ler o código do servidor (sem cache),
// garantir o perfil pendente antes do lote e explicar a recusa.

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const resgate = app.slice(
  app.indexOf("async function resgatarCodigoConvite"),
  app.indexOf("async function tentarCodigoGuardado"));

test("código normaliza hífens, espaços e caixa", () => {
  assert.ok(app.includes('toUpperCase().replace(/[^A-Z0-9]/g, "")'));
  assert.ok(resgate.includes("codigo.length !== 10"));
});

test("resgate exige e-mail confirmado e renova o token", () => {
  assert.ok(resgate.includes("usuario.reload()"));
  assert.ok(resgate.includes("emailVerified"));
  assert.ok(resgate.includes("getIdToken(true)"));
});

test("resgate lê código e perfil do servidor, sem cache", () => {
  assert.ok(resgate.includes("getDocFromServer"));
  assert.ok(resgate.includes('status: "pending"'),
    "cria perfil pendente se não existir antes do lote");
});

test("lote aprova perfil e marca código usado, com erro explicado", () => {
  assert.ok(resgate.includes("writeBatch"));
  assert.ok(resgate.includes('status: "approved", conviteCodigo: codigo'));
  assert.ok(resgate.includes('status: "usado", usadoPor: usuario.uid'));
  assert.ok(resgate.includes("permission-denied"));
  assert.ok(resgate.includes("já foi usado"));
});

test("convite por e-mail recusado não trava o código digitado", () => {
  const entrar = app.slice(app.indexOf("async function entrarNaConta()"));
  assert.ok(entrar.includes("aprovadoPorEmail"));
  assert.ok(entrar.includes("tentarCodigoGuardado()"));
});
