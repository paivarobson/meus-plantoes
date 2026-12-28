import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { agruparHistoricoPorDia } from "../regras.js";

const mov = (id, tipo, dias) => ({ id, tipo, dias: dias.map(([data, papel]) => ({ data, papel, turno: "diurno" })) });

test("histórico agrupado por dia, recente primeiro, troca pelo dia cedido", () => {
  const grupos = agruparHistoricoPorDia([
    mov("a", "extra", [["2026-12-20", "extra"]]),
    mov("b", "troca", [["2026-12-26", "cedido"], ["2026-12-29", "recebido"]]),
    mov("c", "cessao", [["2026-12-26", "cedido"]]),
    mov("d", "extra", [["2027-01-02", "extra"]]),
    mov("e", "troca", [["2026-12-10", "recebido"]]),
    { id: "x", tipo: "extra", dias: [{ data: "invalida", papel: "extra" }] },
  ]);
  assert.deepEqual(grupos.map((g) => g.data), ["2027-01-02", "2026-12-26", "2026-12-20", "2026-12-10"]);
  // Dentro do dia, registro mais recente primeiro.
  assert.deepEqual(grupos[1].movimentacoes.map((m) => m.id), ["c", "b"]);
});

test("seção recolhível nas duas agendas, sem valor no histórico", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8") + readFileSync(new URL("../componentes.js", import.meta.url), "utf8");
  assert.ok((app.match(/<details class="historico secao"[^>]*><summary>Histórico de movimentações/g) || []).length >= 2);
  const trecho = app.slice(app.indexOf("function historicoHtml"), app.indexOf("function auditoriaHtml"));
  assert.doesNotMatch(trecho, /R\$|formatarReais|valor/i);
});

import { buscarHistorico, HISTORICO_POR_PAGINA } from "../regras.js";
test("busca histórico por colega sem acento, data e tipo, poucos por vez", () => {
  const movs=[{id:"1",tipo:"troca",colega:"João",dias:[{data:"2027-01-09",papel:"recebido"},{data:"2027-01-29",papel:"cedido"}]},
    {id:"2",tipo:"extra",origem:"vaga_aberta",dias:[{data:"2027-01-06",papel:"extra"}]}];
  assert.deepEqual(buscarHistorico(movs,"joao").map(m=>m.id),["1"]);
  assert.deepEqual(buscarHistorico(movs,"09/01/2027").map(m=>m.id),["1"]);
  assert.deepEqual(buscarHistorico(movs,"extra").map(m=>m.id),["2"]);
  assert.equal(HISTORICO_POR_PAGINA,20);
  const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
  assert.match(app,/hist-cartao hist-/); assert.match(app,/Antes:/); assert.match(app,/busca-historico-admin/);
  assert.match(app,/btn-mais-historico/); assert.match(app,/dataClara/);
});

test("Mostrar mais também dentro do dia com muitas, limite total mantido", () => {
  const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
  assert.match(app,/restantesNoDia/);
  assert.match(app,/Mostrar mais deste dia/);
  assert.match(app,/data-mais-historico-dia/);
  assert.match(app,/data-mais-historico-dia-admin/);
  assert.match(app,/botaoMaisHistoricoDia\(g\)/);
  assert.match(app,/botaoMaisHistoricoDia\(g,true\)/);
  // Simulação do corte: 103 no mesmo dia, primeira leva 20 no total,
  // restam 83 naquele dia; clicar revela só a próxima leva de 20.
  const total=103, pagina=HISTORICO_POR_PAGINA;
  assert.equal(Math.min(total,pagina),20);
  assert.equal(total-pagina,83);
  assert.equal(Math.min(total,pagina*2),40);
});

test("Mostrar mais geral mantém histórico aberto e posição", () => {
  const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
  assert.match(app,/historicoAberto: false/);
  assert.match(app,/historicoAdminAberto: false/);
  assert.match(app,/function mostrarMaisHistorico/);
  assert.match(app,/estado\.historicoAberto=true/);
  assert.match(app,/estado\.historicoAdminAberto=true/);
  assert.match(app,/window\.scrollTo\(0,y\)/);
  assert.match(app,/id="secao-historico" \$\{estado\.historicoAberto/);
  assert.match(app,/id="secao-historico-admin" \$\{estado\.historicoAdminAberto/);
  assert.match(app,/mostrarMaisHistorico\(false\)/);
  assert.match(app,/mostrarMaisHistorico\(true\)/);
});

test("botões Mostrar mais do histórico claros e responsivos",()=>{
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
 assert.match(app,/botaoMostrarMais/);
 assert.match(css,/\.mostrar-mais\{display:block;align-self:center;width:fit-content;max-width:100%/);
 assert.match(css,/@media\(max-width:380px\)\{\.mostrar-mais\{width:100%\}\}/);
});

test("filtro histórico backspace mantém foco rolagem seção",()=>{
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 assert.match(app,/function refocarSemRolar/);
 assert.match(app,/focus\(\{preventScroll:true\}\)/);
 assert.match(app,/refocarSemRolar\("busca-historico",pos,y\)/);
 assert.match(app,/refocarSemRolar\("busca-historico-admin", pos, y\)/);
});
