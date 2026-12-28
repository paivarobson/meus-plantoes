import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

test("data e hora pt-BR controlado, sem campo nativo", () => {
  assert.doesNotMatch(app, /type="date"|type="time"/);
  assert.match(app, /placeholder="dd\/mm\/aaaa"/);
  assert.match(app, /placeholder="hh:mm"/);
  assert.match(app, /lerDataBr/);
  assert.match(app, /lerHoraBr/);
});

test("valores mostra total mesmo zerado", () => {
  assert.match(app, /valor bruto \$\{prev\.totalCentavos === null \? "incompleto" : formatarReais\(prev\.totalCentavos\)\}/);
});

test("Conta e Ajustes têm título", () => {
  assert.match(app, /<h2>Conta<\/h2>/);
  assert.match(app, /<h2>Ajustes<\/h2>/);
});

test("mostrar senha junto do campo", () => {
  assert.match(app, /class="campo-senha"/);
  assert.match(css, /\.campo-senha\{display:flex/);
});

test("aviso de nova versão só na tela principal", () => {
  assert.match(app, /meus-plantoes-atualizado" && estado\.tela === "principal"/);
});

test("máscara de data só com números, sem barra no teclado", () => {
  assert.match(app, /function mascararData/);
  assert.match(app, /data-mascara="data"/);
  assert.match(app, /Digite só os números\. Exemplo: 09012027/);
  const fn = app.match(/function mascararData[\s\S]*?\n}/)[0];
  const mascararData = new Function(fn + "; return mascararData;")();
  assert.equal(mascararData("09012027"), "09/01/2027");
  assert.equal(mascararData("29012027"), "29/01/2027");
  assert.equal(mascararData("09/01/2027"), "09/01/2027");
  assert.equal(mascararData("0901"), "09/01");
  assert.equal(mascararData(""), "");
});
