import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Regressão: confirmar o e-mail e tocar em "Já confirmei, continuar"
// parecia não fazer nada. Causa: o token antigo ainda trazia
// email_verified=false, o Firestore recusava e o erro não aparecia.

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

test("confirmação de e-mail renova o token antes de entrar", () => {
  const botao = app.slice(app.indexOf("btn-ja-confirmei"));
  assert.ok(botao.includes("getIdToken(true)"), "botão renova o token");
  assert.ok(botao.includes("await entrarNaConta()"), "botão aguarda a entrada");
  assert.ok(botao.includes("aviso(mensagemErro(e))"), "erro aparece para a pessoa");
  const entrar = app.slice(app.indexOf("async function entrarNaConta()"));
  assert.ok(entrar.includes("await comLimite(usuario.getIdToken(true), 5000)"),
    "entrarNaConta renova o token antes do Firestore");
});

test("link de confirmação volta para o aplicativo", () => {
  assert.ok(app.includes("enviarLinkVerificacao"), "helper de envio existe");
  assert.ok(app.includes("handleCodeInApp: false"), "retorno configurado");
  assert.ok(!app.includes("sendEmailVerification(cred.user)"),
    "criação de conta usa o helper com retorno");
  assert.ok(!app.includes("sendEmailVerification(estado.usuario)"),
    "reenvio usa o helper com retorno");
});
