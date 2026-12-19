import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("feedback simples: botão fácil, só texto, nome e e-mail da conta", () => {
  const app = ler("app.js"), index = ler("index.html"), regras = ler("firestore.rules");
  assert.match(index, /id="btn-feedback"[^>]*>Feedback</);
  assert.match(app, /id="feedback-texto"/);
  assert.match(app, /id="feedback-enviar"[^>]*>Enviar</);
  assert.match(app, /formsubmit\.co\/ajax\//);
  assert.match(app, /paivawork@hotmail\.com/);
  assert.match(app, /collection\(db, "feedback"\)/);
  assert.match(regras, /match \/feedback\/\{id\}/);
  assert.match(regras, /allow get, list, delete: if ehAdmin\(\);/);
});
