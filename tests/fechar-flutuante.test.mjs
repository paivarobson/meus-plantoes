import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
test("Fechar flutuante centralizado sem largura inteira",()=>{const m=css.match(/\.folha-fechar-flutuante\{([^}]+)\}/);assert.ok(m);assert.match(m[1],/width:fit-content/);assert.match(m[1],/margin:16px auto 0/);assert.doesNotMatch(m[1],/(^|;)width:100%/)});

const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
test("detalhe do dia com um Fechar só, o flutuante centralizado",()=>{
  const detalhe=app.slice(app.indexOf("function abrirDia("),app.indexOf("function renderAgendaUsuario"));
  for(const trecho of [detalhe]){
    assert.doesNotMatch(trecho,/id="folha-fechar"[^>]*>Fechar</);
    assert.match(trecho,/Um Fechar só: o flutuante centralizado/);
  }
  assert.equal((html.match(/id="btn-fechar-folha-flutuante"/g)||[]).length,1);
});

test("todos os popups com um Fechar só, sem botão interno duplicado",()=>{
  assert.doesNotMatch(app,/id="folha-fechar"/);
  assert.equal((html.match(/id="btn-fechar-folha-flutuante"/g)||[]).length,1);
  for(const fn of ["abrirFeedback","abrirNovidades","abrirDia"]){
    const trecho=app.slice(app.indexOf("function "+fn+"("));
    assert.doesNotMatch(trecho.slice(0,3000),/id="folha-fechar"/,fn);
  }
});

test("Fechar nunca cobre conteúdo: espaço reservado em todo popup",()=>{
  assert.match(css,/#folha-conteudo\{padding-bottom:calc\(84px \+ env\(safe-area-inset-bottom\)\)\}/);
  assert.match(css,/\.folha\{scroll-padding-bottom:calc\(96px \+ env\(safe-area-inset-bottom\)\)\}/);
  assert.match(css,/\.folha-fechar-flutuante\{[^}]*min-height:48px/);
});
test("foto ampliada sem foto não corta",()=>{
  assert.match(css,/\.avatar-ampliado\{width:min\(60vw,260px\);height:min\(60vw,260px\);max-width:100%/);
  assert.match(app,/Sem foto ainda\. Para adicionar, abra Conta\./);
});
