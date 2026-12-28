import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FOTO_PERFIL, fotoPerfilValida, iniciaisDoNome } from "../extras.js";
const ler = (a) => readFileSync(new URL(`../${a}`, import.meta.url), "utf8");

test("perfil no topo com foto ou iniciais abre opções", () => {
  const app = ler("app.js"), html = ler("index.html"), css = ler("styles.css");
  assert.match(html, /id="perfil-topo"/);
  assert.match(app, /id="btn-perfil-topo"/);
  assert.match(app, /id="menu-perfil" role="menu"/);
  for (const opcao of ["conta", "valores", "ajustes", "novidades", "feedback", "sair"])
    assert.match(app, new RegExp(`data-perfil-opcao="${opcao}"`));
  assert.match(app, /avatarHtml\(nome, estado\.perfil\?\.foto, "avatar-topo"\)/);
  assert.match(css, /\.perfil-topo-botao\{width:48px;height:48px/);
  assert.match(css, /\.menu-perfil\{position:absolute;right:0/);
  // Conta continua abaixo da agenda.
  assert.match(app, /id="btn-conta"[^>]*>Conta/);
});

test("foto opcional comprimida, removível, iniciais sem foto", () => {
  const app = ler("app.js");
  assert.equal(FOTO_PERFIL.ladoMax, 256);
  assert.equal(FOTO_PERFIL.comprimidaMaxBytes, 80 * 1024);
  assert.equal(fotoPerfilValida(""), true);
  assert.equal(fotoPerfilValida("data:image/jpeg;base64,abc"), true);
  assert.equal(fotoPerfilValida("data:image/png;base64,abc"), false);
  assert.equal(fotoPerfilValida("x".repeat(120001)), false);
  assert.equal(iniciaisDoNome("Kettleyn Alves Paiva"), "KA");
  assert.equal(iniciaisDoNome(""), "PU");
  assert.match(app, /comprimirFotoPerfil/);
  assert.match(app, /drawImage\(bitmap, x, y, ladoOrigem, ladoOrigem, 0, 0, lado, lado\)/);
  assert.match(app, /id="btn-foto-perfil"/);
  assert.match(app, /id="btn-remover-foto-perfil"/);
  assert.match(app, /salvarFotoPerfil\(""\)/);
});

test("regras: só a pessoa muda a própria foto, admin não", () => {
  const regras = ler("firestore.rules");
  assert.match(regras, /function fotoPerfilValida/);
  assert.match(regras, /hasOnly\(\['nome', 'foto', 'atualizadoEm'\]\)/);
  assert.doesNotMatch(regras, /hasOnly\(\['nome', 'role', 'status', 'atualizadoEm', 'conviteCodigo', 'foto'\]\)/);
});
