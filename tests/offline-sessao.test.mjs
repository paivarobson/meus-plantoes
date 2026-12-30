import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sessaoLocalValida, decidirAberturaSemServidor, erroDeRede } from "../extras.js";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

const sessao = {
  usuario: { uid: "uid-teste", email: "teste@example.com", emailVerified: true },
  perfil: { status: "approved", nome: "Conta de teste" },
  ehAdmin: false,
  dados: { primeiroUsoFeito: true, originais: [], movimentacoes: [], ajustes: {}, auditoria: [] },
};

test("sessão local aprovada abre offline, sem pedir login", () => {
  assert.equal(sessaoLocalValida(sessao), true);
  assert.equal(sessaoLocalValida(sessao, "uid-teste"), true);
  assert.equal(sessaoLocalValida(sessao, "outro-uid"), false);
  assert.equal(decidirAberturaSemServidor({ sessao, online: false }), "local");
  assert.equal(decidirAberturaSemServidor(
    { sessao, online: true, erro: { code: "unavailable" } }), "local");
  assert.equal(decidirAberturaSemServidor(
    { sessao, online: true, erro: new Error("Failed to fetch") }), "local");
});

test("sem sessão aprovada, ou saída com rede, pede login", () => {
  assert.equal(sessaoLocalValida(null), false);
  assert.equal(sessaoLocalValida({ ...sessao, perfil: { status: "pending" } }), false);
  assert.equal(sessaoLocalValida({ ...sessao, dados: null }), false);
  assert.equal(decidirAberturaSemServidor({ sessao: null, online: false }), "entrar");
  assert.equal(decidirAberturaSemServidor({ sessao, online: true }), "entrar");
  assert.equal(erroDeRede({ code: "permission-denied" }), false);
});

test("partida offline usa sessão local, cache e persistência explícita", () => {
  assert.match(app, /browserLocalPersistence/);
  assert.match(app, /if \(!navigator\.onLine\) abrirSessaoLocal\(\);/);
  assert.match(app, /getDocFromCache/);
  assert.match(app, /lerDocComCache\(perfilRef\)/);
  assert.match(app, /guardarSessaoLocal\(true\)/);
  assert.match(app, /limparSessaoLocal\(\);\n  fecharFolha\(\);/);
  // Falha de rede na entrada não joga para a tela de entrar havendo sessão local.
  assert.match(app, /decidirAberturaSemServidor\(\n\s+\{ sessao, uidEsperado: usuario\.uid/);
  // Token não renova offline nem desloga por falha de rede.
  assert.doesNotMatch(app, /Não foi possível renovar a sessão/);
});

test("service worker não trava abertura em rede lenta e precarrega SDK", () => {
  assert.match(sw, /SDK_FIREBASE/);
  assert.match(sw, /tenta de novo o/);
  assert.match(sw, /setTimeout\(\(\) => rejeitar\(new Error\("timeout"\)\), 2500\)/);
});
