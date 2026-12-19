import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
test("células do calendário alinhadas: altura uniforme e número na mesma baseline", () => {
  assert.match(css, /grid-template-rows: auto; grid-auto-rows: 64px/);
  assert.match(css, /\.dia \{[^}]*height: 64px;[^}]*justify-content: flex-start/);
  assert.match(css, /\.dia \.numero \{[^}]*line-height: 18px; height: 18px/);
  assert.match(css, /grid-auto-rows: 60px/);
  assert.match(css, /\.dia \{ height: 60px/);
  assert.doesNotMatch(css, /\.dia \{[^}]*justify-content: center/);
});
