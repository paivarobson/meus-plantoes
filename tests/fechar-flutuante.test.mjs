import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
test("Fechar flutuante centralizado sem largura inteira",()=>{const m=css.match(/\.folha-fechar-flutuante\{([^}]+)\}/);assert.ok(m);assert.match(m[1],/width:fit-content/);assert.match(m[1],/margin:16px auto 0/);assert.doesNotMatch(m[1],/(^|;)width:100%/)});

const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
test("detalhe do dia com um Fechar só, o flutuante centralizado",()=>{
  const detalhe=app.slice(app.indexOf("function abrirDia("),app.indexOf("function abrirDiaSomenteLeitura"));
  const leitura=app.slice(app.indexOf("function abrirDiaSomenteLeitura"),app.indexOf("function renderAgendaUsuario"));
  for(const trecho of [detalhe,leitura]){
    assert.doesNotMatch(trecho,/id="folha-fechar"[^>]*>Fechar</);
    assert.match(trecho,/Um Fechar só: o flutuante centralizado/);
  }
  assert.equal((html.match(/id="btn-fechar-folha-flutuante"/g)||[]).length,1);
});
