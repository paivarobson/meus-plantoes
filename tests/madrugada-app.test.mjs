import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const rules = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
test("madrugada app: espera, convite consumido, código limpo", () => {
  assert.match(app, /mp-espera-nome/);
  assert.match(app, /lote\.delete\(fsMod\.doc\(db, "invites", email\)\)/);
  assert.match(app, /localStorage\.removeItem\("mp-convite-codigo"\)/);
});
test("madrugada app: validação português e modal acessível", () => {
  assert.match(app, /novalidate/); assert.match(app, /campo-senha/);
  assert.match(app, /Escape/); assert.match(html, /aria-modal="true"[^>]*aria-describedby="folha-ajuda-fechar"/);
});
test("madrugada regras: feedback lido e espera recusada pede de novo", () => {
  assert.match(rules, /status in \['novo', 'lido'\]/);
  assert.match(rules, /resource\.data\.status == 'recusado'/);
});
