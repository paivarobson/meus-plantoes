import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FOTO_PERFIL, fotoPerfilValida, iniciaisDoNome } from "../extras.js";
const ler = (a) => readFileSync(new URL(`../${a}`, import.meta.url), "utf8");

test("foto ou iniciais no topo abre menu sem setinha, ampliada dentro da Conta", () => {
  const app = ler("app.js") + ler("componentes.js"), html = ler("index.html"), css = ler("styles.css");
  assert.match(html, /id="perfil-topo"/);
  assert.doesNotMatch(app, /btn-perfil-topo|perfil-menu-botao|▾/);
  assert.match(app, /id="menu-perfil" role="menu"/);
  for (const opcao of ["conta", "valores", "ajustes", "novidades", "feedback", "sair"])
    assert.match(app, new RegExp(`data-perfil-opcao="${opcao}"`));
  assert.match(app, /avatarHtml\(nome, fotoTopo, "avatar-topo"\)/);
  assert.match(css, /\.perfil-topo-botao\{position:relative;width:48px;height:48px/);
  assert.match(css, /\.menu-perfil\{position:absolute;right:0/);
  assert.match(app, /id="btn-foto-perfil-topo"/);
  assert.doesNotMatch(app, /campo-foto-perfil-topo|btn-foto-perfil-menu|data-perfil-opcao="foto"/);
  assert.match(app, /Ver foto de perfil ampliada/);
  assert.match(app, /foto-ampliada/);
  assert.match(app, /id="btn-foto-perfil-avatar"/);
  assert.match(app, /Toque no redondo com suas iniciais ou foto para ver ampliada e trocar/);
  assert.match(css, /\.perfil-foto-selo\{/);
  // Conta continua abaixo da agenda.
  assert.doesNotMatch(app, /id="btn-conta"/);
});

test("foto opcional comprimida, removível, iniciais sem foto", () => {
  const app = ler("app.js") + ler("componentes.js");
  assert.equal(FOTO_PERFIL.ladoMax, 256);
  assert.equal(FOTO_PERFIL.comprimidaMaxBytes, 80 * 1024);
  assert.equal(fotoPerfilValida(""), true);
  assert.equal(fotoPerfilValida("data:image/jpeg;base64,abc"), true);
  assert.equal(fotoPerfilValida("data:image/png;base64,abc"), false);
  assert.equal(fotoPerfilValida("x".repeat(120001)), false);
  assert.equal(iniciaisDoNome("Maria Alves Silva"), "MA");
  assert.equal(iniciaisDoNome(""), "PU");
  assert.match(app, /comprimirFotoPerfil/);
  assert.match(app, /drawImage\(bitmap, x, y, ladoOrigem, ladoOrigem, 0, 0, lado, lado\)/);
  assert.doesNotMatch(app, /id="btn-foto-perfil"/);
  assert.match(app, /itemClicavel\(\{ titulo: "Valores"/);
  assert.match(app, /itemClicavel\(\{ titulo: "Ajustes"/);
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
  assert.match(regras, /hasOnly\(\['nome', 'foto', 'atualizadoEm', 'ultimoAcessoEm'\]\)/);
  assert.doesNotMatch(regras, /hasOnly\(\['nome', 'role', 'status', 'atualizadoEm', 'conviteCodigo', 'foto'\]\)/);
});

test("menu perfil: e-mail truncado com reticências, cabeçalho abre Conta",()=>{
  const app = ler("app.js"), css = ler("styles.css");
  assert.match(app,/<button class="menu-perfil-cabecalho"[^>]*data-perfil-opcao="conta"/);
  assert.match(app,/<small title="\$\{esc\(emailTopo/);
  assert.doesNotMatch(app, /data-perfil-opcao="conta">Conta<\/button>/);
  assert.match(css,/\.menu-perfil-identidade\{min-width:0;flex:1/);
  assert.match(css,/\.menu-perfil-cabecalho b,\.menu-perfil-cabecalho small\{white-space:nowrap;overflow:hidden;text-overflow:ellipsis/);
});

test("popup foto ampliada em simulação adiciona ou troca sem salvar", () => {
  const app = ler("app.js");
  assert.match(app, /id="btn-foto-ampliada-editar"/);
  assert.match(app, /id="campo-foto-ampliada"/);
  assert.match(app, /Simulação: adicionar ou trocar aqui muda só a cópia, nada é salvo/);
  assert.match(app, /Foto simulada: nada foi salvo/);
  const trecho = app.slice(app.indexOf("function abrirFotoAmpliada"), app.indexOf("function atualizarPerfilTopo"));
  assert.match(trecho, /estado\.modoVerComo \?/);
  assert.match(trecho, /btn-foto-ampliada-editar/);
});
