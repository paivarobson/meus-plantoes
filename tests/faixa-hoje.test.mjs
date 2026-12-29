import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
test("faixa de hoje fala natural com emoji e amanhã segue o padrão", () => {
  assert.match(app, /"Hoje tem plantão 💼" : "Hoje é folga 🎉"/);
  assert.match(app, /"Amanhã é folga 🎉"/);
  assert.match(app, /"Amanhã tem plantão 💼"/);
  assert.doesNotMatch(app, /Folga de hoje|Plantão de hoje|Folga amanhã|Plantão amanhã/);
});
