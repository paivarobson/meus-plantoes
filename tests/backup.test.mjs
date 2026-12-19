import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarBackup, lerBackup } from "../backup.js";

test("backup público: exportar e importar de volta sem perder nada", () => {
  const dados = {
    primeiroUsoFeito: true,
    originais: [{ id: "o1", data: "2027-01-04", turno: "diurno" }],
    movimentacoes: [{ id: "m1", tipo: "extra", origem: "vaga_aberta", colega: "",
      nota: "", desfeita: false, dias: [{ data: "2027-01-05", papel: "extra", turno: "diurno" }] }],
    ajustes: { capitalUf: "CE", limiteMovimentacoesMes: 3 },
  };
  const arquivo = gerarBackup(dados, "1.0.teste", "2027-01-01T00:00:00.000Z");
  assert.equal(arquivo.formato, 1);
  assert.deepEqual(arquivo.contagens, { originais: 1, movimentacoes: 1 });
  const { dados: lidos, previa } = lerBackup(arquivo);
  assert.deepEqual(lidos.originais, dados.originais);
  assert.deepEqual(lidos.movimentacoes, dados.movimentacoes);
  assert.equal(previa.originais, 1);
  assert.equal(previa.periodo.inicio, "2027-01-04");
  assert.equal(previa.periodo.fim, "2027-01-05");
});

// Fixture fictícia no formato do aplicativo privado atual: mesma
// estrutura, nenhum dado real.
const backupPrivadoFicticio = {
  app: "meus-plantoes",
  version: "1.9.ficticio",
  exportedAt: "2026-12-16T22:38:00-03:00",
  counts: { settings: 1, originalShifts: 3, movements: 4, auditEvents: 0 },
  checksum: "ficticio",
  data: {
    settings: {
      dayStart: "07:00", dayEnd: "19:00", nightStart: "19:00", nightEnd: "07:00",
      movementLimit: 3, maxWorkStreak: 3, restAfterMaxStreak: 2,
      calendarView: "mes", workLocation: "Fortaleza/CE",
      holidayNationalEnabled: true, holidayStateEnabled: true, holidayMunicipalEnabled: true,
      holidayLocalPayAsWeekend: false, holidayLocalPayConfirmed: false,
      holidayCustom: [], holidayHidden: [],
      productionWindowStartDay: 21, productionWindowEndDay: 20,
      payDayWeekdayCents: 1000, payDayWeekendCents: 1500,
      payNightCents: 1200, payNightWeekendCents: 1800,
    },
    originalShifts: [
      { id: 1, date: "2027-01-04", kind: "diurno", isDemo: false, createdAt: "x" },
      { id: 2, date: "2027-01-07", kind: "diurno", isDemo: false, createdAt: "x" },
      { id: 3, date: "2027-01-10", kind: "h24", isDemo: false, createdAt: "x" },
    ],
    movements: [
      { id: 1, type: "extra", extraOrigin: "vaga_aberta", fromDate: null, fromKind: null,
        toDate: "2027-01-05", toKind: "diurno", colleague: "", note: "",
        status: "active", isDemo: false, createdAt: "x", cancelledAt: null },
      { id: 2, type: "extra", extraOrigin: "cedido_colega", fromDate: null, fromKind: null,
        toDate: "2027-01-12", toKind: "h24", colleague: "Colega Fictícia", note: "",
        status: "cancelled", isDemo: false, createdAt: "x", cancelledAt: "y" },
      { id: 3, type: "troca", extraOrigin: null, fromDate: null, fromKind: null,
        toDate: "2027-01-14", toKind: "diurno", colleague: "", note: "",
        status: "active", isDemo: false, createdAt: "x", cancelledAt: null },
      { id: 4, type: "recebido", extraOrigin: null, fromDate: null, fromKind: null,
        toDate: "2027-01-16", toKind: "diurno", colleague: "", note: "",
        status: "active", isDemo: false, createdAt: "x", cancelledAt: null },
    ],
    auditEvents: [],
    meta: [],
  },
};

test("backup do aplicativo atual é aceito e convertido", () => {
  const { dados, previa } = lerBackup(backupPrivadoFicticio);
  assert.equal(previa.origem, "backup do aplicativo atual");
  assert.equal(previa.originais, 3);
  assert.equal(previa.movimentacoesAtivas, 3);
  assert.equal(previa.movimentacoesDesfeitas, 1);
  assert.equal(previa.capitalUf, "CE");
  assert.equal(previa.temTaxas, true);
  // h24 vira 24h; cancelada vira desfeita; recebido antigo vira extra.
  assert.equal(dados.originais[2].turno, "24h");
  assert.equal(dados.movimentacoes[1].desfeita, true);
  assert.equal(dados.movimentacoes[1].dias[0].turno, "24h");
  assert.equal(dados.movimentacoes[3].tipo, "extra");
  assert.equal(dados.movimentacoes[3].origem, "cedido_colega");
  // Troca histórica só com o dia recebido: lado cedido não é inventado.
  assert.deepEqual(dados.movimentacoes[2].dias,
    [{ data: "2027-01-14", papel: "recebido", turno: "diurno" }]);
  assert.equal(dados.ajustes.taxaDiurnaSemanaCentavos, 1000);
  assert.equal(dados.ajustes.janelaInicioDia, 21);
});

test("arquivo desconhecido ou quebrado é recusado com explicação", () => {
  assert.throws(() => lerBackup({ qualquer: "coisa" }), /não é um backup/);
  assert.throws(() => lerBackup(null), /inválido/);
  assert.throws(() => lerBackup({
    formato: 1,
    dados: { originais: [{ data: "04/01/2027" }], movimentacoes: [] },
  }), /data inválida/);
});
