import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cabecalhoFecharPopup, deveFecharPopupArrasto } from "../componentes.js";
const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const componentes=readFileSync(new URL("../componentes.js",import.meta.url),"utf8");

test("X superior componentizado, acessível e sem Fechar flutuante (D82)",()=>{
  const cabecalho=cabecalhoFecharPopup();
  assert.match(cabecalho,/data-popup-arrasto/);
  assert.match(cabecalho,/id="btn-fechar-popup"[^>]*aria-label="Fechar"[^>]*title="Fechar"/);
  assert.match(cabecalho,/popup-fechar-icone/);
  assert.match(cabecalho,/id="folha-ajuda-fechar"/);
  assert.equal((html.match(/id="popup-cabecalho"/g)||[]).length,1);
  assert.match(html,/aria-describedby="folha-ajuda-fechar"/);
  assert.match(app,/popup-cabecalho"\)\.innerHTML = cabecalhoFecharPopup\(\)/);
  assert.doesNotMatch(html+app+css,/btn-fechar-folha-flutuante|folha-fechar-flutuante/);
  assert.match(css,/\.popup-topo\{position:sticky;[^}]*touch-action:none/);
  assert.match(css,/\.popup-fechar-x\{width:44px;height:44px;min-width:44px;min-height:44px/);
  assert.match(css,/\.popup-fechar-x:focus-visible\{outline:3px/);
  assert.match(css,/prefers-reduced-motion:reduce/);
});

test("todos os popups herdam a folha única e nenhum monta Fechar próprio",()=>{
  assert.ok((app.match(/abrirFolha\(/g)||[]).length>=9); // Novidades monta html paginado e abre pela mesma folha
  assert.doesNotMatch(app,/id="folha-fechar"|>Fechar<\/button>/);
  assert.equal((componentes.match(/id="btn-fechar-popup"/g)||[]).length,1);
});

test("tocar fora, Esc e voltar do aparelho fecham pelo mesmo padrão",()=>{
  assert.match(app,/e\.target\.id === "folha"\) fecharFolha\(\); \/\/ tocar fora fecha/);
  assert.match(app,/e\.key === "Escape"\) \{ e\.preventDefault\(\); fecharFolha\(\);/);
  assert.match(app,/history\.pushState\(\{ meusPlantoesPopup: true \}/);
  assert.match(app,/window\.addEventListener\("popstate"/);
  assert.match(app,/fecharFolha\(\{ doVoltar: true \}\)/);
  assert.match(app,/ignorarProximoPopstate = true;[\s\S]*history\.back\(\)/);
  assert.match(app,/focoAntesFolha\?\.focus\?\.\(\)/);
});

test("arrastar para baixo fecha no limiar ou gesto rápido, curto volta",()=>{
  assert.equal(deveFecharPopupArrasto({deslocamento:89,duracaoMs:1000}),false);
  assert.equal(deveFecharPopupArrasto({deslocamento:90,duracaoMs:1000}),true);
  assert.equal(deveFecharPopupArrasto({deslocamento:40,duracaoMs:50}),true);
  assert.equal(deveFecharPopupArrasto({deslocamento:40,duracaoMs:500}),false);
  assert.match(app,/pointerdown/); assert.match(app,/pointermove/);
  assert.match(app,/pointerup/); assert.match(app,/pointercancel/);
  assert.match(app,/deveFecharPopupArrasto/);
});

test("foto ampliada sem foto não corta",()=>{
  assert.match(css,/\.avatar-ampliado\{width:min\(60vw,260px\);height:min\(60vw,260px\);max-width:100%/);
  assert.match(app,/Ver foto de perfil ampliada/);
});

test("X circular fixo alinhado sem cobrir texto ao rolar",()=>{
 const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
 const comp=readFileSync(new URL("../componentes.js",import.meta.url),"utf8");
 assert.match(css,/\.popup-topo\{position:sticky;top:0;[^}]*margin:0 -18px 8px;padding:8px 18px;background:var\(--cartao\);border-bottom/);
 assert.match(css,/\.popup-fechar-x\{[^}]*border-radius:50%/);
 assert.match(comp,/popup-fechar-icone/);
});
