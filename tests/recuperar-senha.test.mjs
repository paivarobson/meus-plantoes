import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
test("recuperar senha visível abaixo da senha e antes de entrar", () => {
  const iSenha = app.indexOf('id="campo-senha"');
  const iRecuperar = app.indexOf('id="btn-esqueci"');
  const iEntrar = app.indexOf('class="botao principal" type="submit"');
  assert.ok(iSenha < iRecuperar && iRecuperar < iEntrar);
  assert.match(app, />Recuperar senha<\/button>/);
  assert.match(css, /\.recuperar-senha\{width:100%/);
});
test("resposta não revela se e-mail tem conta", () => {
  assert.match(app, /Se este e-mail tiver conta, enviamos um link/);
  assert.match(app, /auth\/user-not-found/);
  assert.doesNotMatch(app, /Enviamos um link para trocar a senha/);
});
