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
  assert.match(app, /function mostrarAvisoAtualizacao\(\) \{\n  if \(estado\.tela !== "principal"\) return;/);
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

test("nova versão: atualizar agora, depois, campo não salvo, sem recarregar sozinho (D44)", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="atualizar-agora"[^>]*>Atualizar agora</);
  assert.match(html, /id="atualizar-depois"[^>]*>Depois</);
  assert.match(app, /campoMexido/);
  assert.match(app, /pode não ter sido salvo/);
  assert.doesNotMatch(app, /controllerchange[\s\S]{0,120}location\.reload/);
  assert.equal((app.match(/location\.reload\(\)/g) || []).length, 1);
});

test("checagem de nova versão com aba aberta: foco, visível, online e periódica", () => {
  assert.match(app, /async function checarNovaVersao/);
  assert.match(app, /fetch\("novidades\.js", \{ cache: "no-store" \}\)/);
  assert.match(app, /versaoMaisNova\(publicada, VERSAO\)/);
  assert.match(app, /visibilitychange[\s\S]{0,120}checarNovaVersao/);
  assert.match(app, /addEventListener\("focus", checarNovaVersao\)/);
  assert.match(app, /addEventListener\("online", checarNovaVersao\)/);
  assert.match(app, /setInterval\(checarNovaVersao, 5 \* 60 \* 1000\)/);
  assert.match(app, /versaoDispensada = versaoNovaDetectada/);
  const fn = app.match(/function versaoMaisNova[\s\S]*?\n}/)[0];
  const versaoMaisNova = new Function(fn + "; return versaoMaisNova;")();
  assert.equal(versaoMaisNova("1.13.20261228.1115", "1.13.20261228.1101"), true);
  assert.equal(versaoMaisNova("1.13.20261228.1101", "1.13.20261228.1101"), false);
  assert.equal(versaoMaisNova("1.9.20261228.9999", "1.13.20261228.1101"), false);
});
