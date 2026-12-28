import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { impedimentoMovimentacao } from "../regras.js";

// Caso do teste do dono em 28/12/2026: dia 1 já Extra, dia 2 Original,
// tentativa de trocar o dia 4 (folga) pelo dia 1. Antes registrava e
// ficava dia 1 Extra e dia 4 Troca, sem Trocado. Agora bloqueia.
const originais = [{ id: "o2", data: "2026-12-02", turno: "diurno" }];
const movimentacoes = [{
  id: "e1", tipo: "extra", origem: "vaga_aberta", desfeita: false,
  dias: [{ data: "2026-12-01", papel: "extra", turno: "diurno" }],
}];
const troca = (cedido, recebido) => ({
  id: "nova", tipo: "troca", desfeita: false,
  dias: [
    { data: cedido, papel: "cedido", turno: "diurno" },
    { data: recebido, papel: "recebido", turno: "diurno" },
  ],
});

test("troca pelo dia que já é Extra bloqueia sem registrar", () => {
  const aviso = impedimentoMovimentacao(originais, movimentacoes, troca("2026-12-01", "2026-12-04"));
  assert.match(aviso, /já tem plantão nesse dia \(Extra\)/);
  assert.match(aviso, /escala original/);
  assert.match(aviso, /Nada foi registrado/);
});

test("troca para dia já de plantão Original ou Extra bloqueia", () => {
  assert.match(
    impedimentoMovimentacao(originais, movimentacoes, troca("2026-12-02", "2026-12-01")),
    /já tem plantão nesse dia \(Extra\)/);
  const originais2 = [...originais, { id: "o5", data: "2026-12-05", turno: "diurno" }];
  assert.match(
    impedimentoMovimentacao(originais2, movimentacoes, troca("2026-12-02", "2026-12-05")),
    /já tem plantão nesse dia \(Original\)/);
});

test("troca válida cede Original e pega folga", () => {
  assert.equal(impedimentoMovimentacao(originais, movimentacoes, troca("2026-12-02", "2026-12-04")), null);
});

test("cessão só sobre Original e extra só em folga", () => {
  const cessaoExtra = { id: "c", tipo: "cessao", dias: [{ data: "2026-12-01", papel: "cedido", turno: "diurno" }] };
  assert.match(impedimentoMovimentacao(originais, movimentacoes, cessaoExtra), /escala original/);
  const extraSobreOriginal = { id: "x", tipo: "extra", dias: [{ data: "2026-12-02", papel: "extra", turno: "diurno" }] };
  assert.match(impedimentoMovimentacao(originais, movimentacoes, extraSobreOriginal), /já tem plantão/);
  const extraFolga = { id: "y", tipo: "extra", dias: [{ data: "2026-12-04", papel: "extra", turno: "diurno" }] };
  assert.equal(impedimentoMovimentacao(originais, movimentacoes, extraFolga), null);
});

test("tela confere o impedimento antes de gravar, sem salvar mesmo assim", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const trecho = app.slice(app.indexOf("function confirmarMovimentacao"),
    app.indexOf("const { alertas } = simular("));
  assert.match(trecho, /impedimentoMovimentacao/);
  assert.match(trecho, /if \(impedimento\) \{ aviso\(impedimento\); return; \}/);
});
