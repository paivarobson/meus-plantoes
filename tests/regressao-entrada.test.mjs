import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
test("pontinho de Novidades some: hidden vence o display", () => {
  assert.match(css, /\.novidades-marca\[hidden\]\{display:none\}/);
});
test("e-mail digitado sincroniza a cada tecla e erro some ao corrigir", () => {
  assert.match(app, /campoEmail\.addEventListener\("input"/);
  assert.match(app, /estado\.emailDigitado = campoEmail\.value;/);
});
test("trocar de aba não carrega erro nem valor velho", () => {
  assert.match(app, /tabE\.addEventListener\("click", \(\) => \{ estado\.emailDigitado = campoEmail\.value; estado\.erroEntrar = "";/);
  assert.match(app, /tabC\.addEventListener\("click", \(\) => \{ estado\.emailDigitado = campoEmail\.value; estado\.erroEntrar = "";/);
});
