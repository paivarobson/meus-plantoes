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
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.equal((app.match(/<details class="historico secao"><summary>Histórico de movimentações<\/summary>/g) || []).length, 2);
  const trecho = app.slice(app.indexOf("function historicoHtml"), app.indexOf("function auditoriaHtml"));
  assert.doesNotMatch(trecho, /R\$|formatarReais|valor/i);
});
