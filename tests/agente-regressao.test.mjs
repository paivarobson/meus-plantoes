import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const agente = readFileSync(new URL("../tools/agente-regressao.mjs", import.meta.url), "utf8");

test("agente de regressão é portão pré-publicação com conta de teste", () => {
  assert.match(agente, /inventario-telas\.json/);
  assert.match(agente, /testador-roteiro\.mjs/);
  assert.match(agente, /conta de teste sem 'teste'/);
  assert.match(agente, /process\.exit\(defeitos\.length \? 1 : 0\)/);
  assert.match(agente, /excecao-urgente/);
  assert.match(agente, /nao-clicado-seguranca/);
});
