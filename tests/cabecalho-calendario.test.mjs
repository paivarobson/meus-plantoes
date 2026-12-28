import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
test("cabeçalho dezembro no celular em grade limpa, semana sem corte", () => {
  assert.ok(css.includes('grid-template-areas:"mes anterior hoje seguinte" "visao visao visao visao"'));
  assert.ok(css.includes(".cal-cabecalho .mes{white-space:nowrap"));
  assert.ok(css.includes(".dia-semana{white-space:nowrap"));
});
