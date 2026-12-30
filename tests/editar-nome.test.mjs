import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (a) => readFileSync(new URL(`../${a}`, import.meta.url), "utf8");
test("Conta permite editar o nome e salva no perfil", () => {
  const app = ler("app.js");
  assert.match(app, /class="perfil-nome-clicavel grow" type="button" id="btn-editar-nome" aria-label="Editar nome da conta"/);
  assert.doesNotMatch(app, /id="btn-editar-nome">Editar nome/);
  assert.match(app, /id="campo-nome-conta"/);
  assert.match(app, /updateDoc\(fsMod\.doc\(db, "profiles", estado\.usuario\.uid\)/);
  assert.match(app, /nome: novoNome, atualizadoEm:/);
});
test("regras permitem a própria pessoa mudar só nome e foto", () => {
  const regras = ler("firestore.rules");
  assert.match(regras, /dono\(uid\)[\s\S]*?hasOnly\(\['nome', 'foto', 'atualizadoEm', 'ultimoAcessoEm'\]\)/);
});
