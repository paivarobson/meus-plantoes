import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), "utf8");

test("tela principal sem texto de sincronização no estado normal", () => {
  const app = ler("app.js");
  assert.doesNotMatch(app, /Tudo salvo na sua conta/);
  assert.match(app, /const problema = estado\.sincronizando && !navigator\.onLine;/);
  assert.match(app, /el\.hidden = !problema;/);
  assert.match(app, /<p class="estado-sync" id="estado-sync" hidden><\/p>/);
  // Estado de sincronização continua visível em Conta.
  assert.match(app, /Sincronizado/);
});

test("rodapé só com autoria, versão e feedback", () => {
  const index = ler("index.html");
  assert.match(index, /<footer class="rodape">Feito por Robson Paiva · versão <span id="versao-app"><\/span> · <button class="link-botao rodape-feedback" id="btn-feedback" type="button">Feedback<\/button><\/footer>/);
});
