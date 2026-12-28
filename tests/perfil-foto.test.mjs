import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FOTO_PERFIL, fotoPerfilValida, iniciaisDoNome } from "../extras.js";
const ler = (a) => readFileSync(new URL(`../${a}`, import.meta.url), "utf8");

test("redondo com foto ou iniciais troca foto direto e seta abre opções", () => {
  const app = ler("app.js"), html = ler("index.html"), css = ler("styles.css");
  assert.match(html, /id="perfil-topo"/);
  assert.match(app, /id="btn-perfil-topo"/);
  assert.match(app, /id="menu-perfil" role="menu"/);
  for (const opcao of ["foto", "conta", "valores", "ajustes", "novidades", "feedback", "sair"])
    assert.match(app, new RegExp(`data-perfil-opcao="${opcao}"`));
  assert.match(app, /avatarHtml\(nome, fotoTopo, "avatar-topo"\)/);
  assert.match(css, /\.perfil-topo-botao\{position:relative;width:48px;height:48px/);
  assert.match(css, /\.menu-perfil\{position:absolute;right:0/);
  assert.match(app, /id="btn-foto-perfil-topo"/);
  assert.match(app, /id="campo-foto-perfil-topo"/);
  assert.match(app, /btn-foto-perfil-topo.*addEventListener\("click", escolherFoto\)/s);
  assert.match(app, /id="btn-foto-perfil-menu"/);
  assert.match(app, /id="btn-foto-perfil-avatar"/);
  assert.match(app, /Toque no redondo com suas iniciais ou foto para trocar/);
  assert.match(css, /\.perfil-menu-botao\{width:32px;height:48px/);
  assert.match(css, /\.perfil-foto-selo\{/);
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
  assert.doesNotMatch(app, /id="btn-foto-perfil"/);
  assert.match(app, /class="item-conta item-clicavel" type="button" data-ir="valores"/);
  assert.match(app, /class="item-conta item-clicavel" type="button" data-ir="ajustes"/);
  assert.doesNotMatch(app, /data-ir="(valores|ajustes|administracao)">(Abrir|Editar)</);
  assert.match(app, /<summary>Auditoria<\/summary>/);
  assert.doesNotMatch(app, /Auditoria \(\$\{eventos\.length\}\)/);
  assert.doesNotMatch(app, /Mostrando \$\{visiveis\.length\} de/);
  assert.doesNotMatch(app, /Mostrar mais \(\$\{total/);
  assert.match(app, /id="btn-remover-foto-perfil"/);
  assert.match(app, /salvarFotoPerfil\(""\)/);
});

test("regras: só a pessoa muda a própria foto, admin não", () => {
  const regras = ler("firestore.rules");
  assert.match(regras, /function fotoPerfilValida/);
  assert.match(regras, /hasOnly\(\['nome', 'foto', 'atualizadoEm'\]\)/);
  assert.doesNotMatch(regras, /hasOnly\(\['nome', 'role', 'status', 'atualizadoEm', 'conviteCodigo', 'foto'\]\)/);
});
