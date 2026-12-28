import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), "utf8");

test("indicador discreto de sincronização na tela principal", () => {
  const app = ler("app.js");
  assert.doesNotMatch(app, /Tudo salvo na sua conta/);
  assert.match(app, /Sincronizando…/);
  assert.match(app, /Atualizado ✓/);
  assert.match(app, /Sem conexão\. Salva ao voltar\./);
  assert.match(app, /<p class="estado-sync" id="estado-sync" hidden><\/p>/);
  // Estado de sincronização continua visível em Conta.
  assert.match(app, /Sincronizado/);
});

test("rodapé só com autoria, versão, novidades e feedback", () => {
  const index = ler("index.html");
  assert.match(index, /btn-novidades/);
  assert.match(index, /btn-feedback/);
});

test("trava de versão antiga não salva por cima", () => {
  const app = ler("app.js");
  assert.match(app, /versaoGravacao: VERSAO/);
  assert.match(app, /versaoMaisNova\(estado\.versaoDadosServidor, VERSAO\)/);
  assert.match(app, /Atualize antes de mexer/);
});

test("gravação confere servidor antes de salvar por cima", () => {
  const app = ler("app.js");
  assert.match(app, /getDocFromServer\(estado\.fb\.docRef\)/);
  assert.match(app, /Houve atualização em outro lugar\. Sua mudança não foi salva/);
  assert.match(app, /baseAtualizadoEm/);
});
