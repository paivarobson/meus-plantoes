import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

test("lançar escala: marca de hoje diferente, seleção mantém a cor", () => {
  assert.match(css, /\.dia\.hoje \{ box-shadow: inset 0 0 0 2px #ea580c; \}/);
  assert.match(css, /\.tempo-dia\.hoje \{ box-shadow: inset 0 0 0 2px #ea580c; \}/);
  assert.match(css, /\.dia\.selecionado \{ outline: 3px solid var\(--accent, #0f766e\); outline-offset: -3px; \}/);
});
