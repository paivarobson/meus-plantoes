import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";

test("código público sem valores pessoais nem modelo real de desconto (D84)", () => {
  const saida = execFileSync("node", ["tools/auditar-publico.mjs"], { encoding: "utf8" });
  assert.match(saida, /"auditoriaPublico":"ok"/);
});
