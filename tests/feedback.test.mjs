import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("feedback simples: botão fácil, só texto, nome e e-mail da conta", () => {
  const app = ler("app.js"), index = ler("index.html"), regras = ler("firestore.rules");
  assert.match(index, /id="btn-feedback"[^>]*>Feedback</);
  assert.match(app, /id="feedback-texto"/);
  assert.match(app, /id="feedback-enviar"[^>]*>Enviar</);
  assert.match(app, /api\.web3forms\.com\/submit/);
  assert.doesNotMatch(app, /formsubmit/);
  assert.match(app, /paivawork@hotmail\.com/);
  assert.match(app, /access_key: WEB3FORMS_ACCESS_KEY/);
  const config = ler("firebase-config.js");
  assert.match(config, /WEB3FORMS_ACCESS_KEY = "PREENCHER"/);
  assert.match(config, /web3forms\.com/);
  assert.match(app, /collection\(db, "feedback"\)/);
  assert.match(regras, /match \/feedback\/\{id\}/);
  assert.match(regras, /allow get, list, delete: if ehAdmin\(\);/);
});
