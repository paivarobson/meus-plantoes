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
  assert.match(app, /formsubmit\.co\/ajax/);
  assert.match(app, /contingência/);
  assert.ok(app.indexOf("api.web3forms.com") < app.indexOf("formsubmit.co"), "Web3Forms primeiro");
  assert.match(app, /paivawork@hotmail\.com/);
  assert.match(app, /access_key: WEB3FORMS_ACCESS_KEY/);
  const config = ler("firebase-config.js");
  assert.doesNotMatch(config, /WEB3FORMS_ACCESS_KEY = "PREENCHER"/);
  assert.match(config, /FORMSUBMIT_ALIAS/);
  assert.match(config, /Web3Forms/);
  assert.match(app, /collection\(db, "feedback"\)/);
  assert.match(regras, /match \/feedback\/\{id\}/);
  assert.match(regras, /allow get, list, delete: if ehAdmin\(\);/);
});
