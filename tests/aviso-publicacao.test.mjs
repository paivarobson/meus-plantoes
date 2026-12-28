import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (a) => readFileSync(new URL(`../${a}`, import.meta.url), "utf8");

test("aviso de nova versão vem da publicação no servidor, sem checagem periódica", () => {
  const app = ler("app.js");
  assert.match(app, /escutarVersaoPublicada/);
  assert.match(app, /doc\(db, "app", "versaoPublicada"\)/);
  assert.doesNotMatch(app, /setInterval\(checarNovaVersao/);
  assert.doesNotMatch(app, /checarNovaVersao/);
  // Trocar de aba não recarrega: aviso com botão segue.
  assert.match(app, /atualizar-agora/);
  assert.match(app, /atualizar-depois/);
});

test("fechar e reabrir atualiza: service worker busca na rede sem cache", () => {
  const sw = ler("sw.js");
  assert.match(sw, /cache: "no-store"/);
  assert.doesNotMatch(sw, /cache: "no-cache"\);\n      if \(resposta\.ok\) await cache\.put\(event\.request/);
});

test("regras: versão publicada legível, escrita só do administrador", () => {
  const regras = ler("firestore.rules");
  assert.match(regras, /match \/app\/\{documento\}/);
  assert.match(regras, /allow get: if documento == 'versaoPublicada'/);
  assert.match(regras, /allow create, update: if ehAdmin\(\) && documento == 'versaoPublicada'/);
});

test("publicação grava a versão no servidor", () => {
  const script = ler("tools/publicar-versao.mjs");
  assert.match(script, /app\/versaoPublicada/);
  assert.match(script, /includes\("teste"\)/);
});

test("gravação confirma antes da mensagem de sucesso e desfaz em erro", () => {
  const app = ler("app.js");
  // Defeito da 1.15.20261228.1152: campo novo no topo do documento
  // recusado pelas regras, toda gravação sem permissão, e a tela
  // dizia "removido" antes de confirmar.
  assert.doesNotMatch(app, /atualizadoEm: agoraIso,\n    versaoGravacao: VERSAO,/);
  assert.match(app, /versaoGravacao: VERSAO \}/);
  assert.match(app, /await gravar;/);
  assert.match(app, /Não foi possível salvar/);
  assert.match(app, /if \(await salvar\(\)\) aviso\("Plantão original removido\."\)/);
  assert.doesNotMatch(app, /salvar\(\); fecharFolha\(\); render\(\); aviso\(/);
});

test("aviso some quando já está na versão publicada, sem laço", () => {
  const app = ler("app.js");
  // Defeito relatado em 28/12: clicar Atualizar atualizava, mas o
  // aviso permanecia. Mensagem do service worker sozinha não mostra
  // aviso; só versão publicada mais nova que a do código mostra.
  assert.match(app, /!versaoNovaDetectada \|\| !versaoMaisNova\(versaoNovaDetectada, VERSAO\)/);
  assert.match(app, /Já está na versão publicada: limpa e esconde o aviso/);
  // Atualizar limpa o cache do código antes de recarregar.
  assert.match(app, /caches\.delete\(c\)/);
  assert.match(app, /registro\?\.update\(\)/);
});

test("botão Atualizar recarrega mesmo se limpeza travar", () => {
  const app = ler("app.js");
  // Defeito relatado em 28/12: clicar Atualizar não fazia nada.
  // caches.delete/registro.update() sem limite podiam nunca
  // responder e o reload nunca chegava; confirmação disparava
  // sempre porque campoMexido nunca zerava.
  assert.match(app, /Promise\.race\(\[limpar, new Promise/);
  assert.match(app, /setTimeout\(r, 900\)/);
  assert.match(app, /botao\.textContent = "Atualizando…"/);
  assert.match(app, /if \(folhaAberta && campoMexido &&/);
});

test("aviso de nova versão preso no topo, sem cobrir o rodapé", () => {
  const html = ler("index.html");
  const css = ler("styles.css");
  // No fluxo, logo abaixo do título e antes do conteúdo e do rodapé:
  // visível sem rolar e nunca sobre a linha Feito por/versão.
  assert.ok(html.indexOf('id="aviso-atualizacao"') < html.indexOf('id="app"'));
  assert.ok(html.indexOf('id="aviso-atualizacao"') < html.indexOf('class="rodape"'));
  assert.match(css, /\.aviso-atualizacao\{position:sticky;top:calc\(8px \+ env\(safe-area-inset-top\)\)/);
  assert.doesNotMatch(css, /\.aviso-atualizacao\{position:fixed/);
});

test("Atualizar agora não entra em laço com página ainda propagando", () => {
  const app = ler("app.js");
  const sw = ler("sw.js");
  const script = ler("tools/publicar-versao.mjs");
  // Defeito relatado em 28/12 na web: clicar Atualizar recarregava,
  // a versão não mudava e o aviso persistia. Causa: aviso do
  // servidor chegava antes da página nova propagar e o recarregar
  // pegava cópia velha. Agora o botão confere o código no ar sem
  // cache antes de recarregar e avisa se ainda está chegando.
  assert.match(app, /fetch\("app\.js\?atualizar=" \+ Date\.now\(\), \{ cache: "no-store" \}\)/);
  assert.match(app, /A atualização ainda está chegando/);
  assert.match(app, /location\.replace\(location\.pathname \+ "\?atualizar="/);
  assert.match(app, /URLSearchParams\(location\.search\)\.has\("atualizar"\)/);
  // Service worker: navegação marcada força busca fresca de todo o
  // código com endereço único; nome do cache lido sem cópia velha.
  assert.match(sw, /atualizacaoForcadaAte/);
  assert.match(sw, /url\.searchParams\.has\("atualizar"\)/);
  assert.match(sw, /fetch\("app\.js\?atualizar=" \+ Date\.now\(\), \{ cache: "no-store" \}\)/);
  // Publicação só grava o aviso depois de a página servir a versão.
  assert.match(script, /página ainda não serve a versão/);
  assert.match(script, /aviso não gravado/);
});

test("histórico sem número, Mostrar mais mantido", () => {
  const app = ler("app.js");
  assert.doesNotMatch(app, /Histórico de movimentações \(\$\{/);
  assert.doesNotMatch(app, /Mostrando \$\{visiveis\} de/);
  assert.doesNotMatch(app, /Mostrando \$\{visiveisHist\} de/);
  assert.doesNotMatch(app, /Mostrar mais deste dia \(\$\{/);
  assert.match(app, /botaoMostrarMais\(\{ id: "btn-mais-historico"/);
  assert.match(app, /botaoMostrarMais\(\{ id: "btn-mais-historico-admin"/);
  assert.match(app, /texto: "Mostrar mais deste dia"/);
});
