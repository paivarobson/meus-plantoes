import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarBackup, lerBackup, nomeArquivoBackup } from "../backup.js";
import { registrarEventoAuditoria } from "../extras.js";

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
  assert.deepEqual(arquivo.contagens, { originais: 1, movimentacoes: 1, auditoria: 0 });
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
    app: "meus-plantoes", formato: 1,
    contagens: { originais: 1, movimentacoes: 0 },
    dados: { originais: [{ id: "o1", data: "04/01/2027", turno: "diurno" }], movimentacoes: [] },
  }), /data inválida/);
});

function arquivoPublico(dados, extra = {}) {
  return {
    app: "meus-plantoes", formato: 1, versaoApp: "teste",
    contagens: {
      originais: dados.originais?.length ?? 0,
      movimentacoes: dados.movimentacoes?.length ?? 0,
      auditoria: dados.auditoria?.length ?? 0,
    },
    dados, ...extra,
  };
}

test("backup incoerente é recusado antes da prévia, em português", () => {
  const base = () => ({
    originais: [{ id: "o1", data: "2027-01-04", turno: "diurno" }],
    movimentacoes: [], ajustes: {}, auditoria: [], primeiroUsoFeito: true,
  });
  const casos = [
    [{ ...base(), originais: [{ id: "o1", data: "2027-02-30", turno: "diurno" }] }, /data inválida/],
    [{ ...base(), originais: [{ id: "o1", data: "2027-13-01", turno: "diurno" }] }, /data inválida/],
    [{ ...base(), originais: [{ id: "o1", data: "2027-01-04", turno: "madrugada" }] }, /turno inválido/],
    [{ ...base(), originais: [
      { id: "o1", data: "2027-01-04", turno: "diurno" },
      { id: "o2", data: "2027-01-04", turno: "noturno" }] }, /mesmo dia/],
    [{ ...base(), movimentacoes: [{ id: "m1", tipo: "extra", origem: "vaga_aberta",
      dias: [{ data: "2027-01-05", papel: "cedido", turno: "diurno" }] }] }, /incoerentes/],
    [{ ...base(), movimentacoes: [{ id: "m1", tipo: "cessao", origem: null, dias: [] }] },
      /sem dia/],
    [{ ...base(), ajustes: { taxaDiurnaSemanaCentavos: -1 } }, /Valor da hora inválido/],
    [{ ...base(), ajustes: { janelaInicioDia: 99 } }, /fora da faixa/],
    [{ ...base(), ajustes: { feriadosPersonalizados: [
      { mesDia: "02-31", nome: "X", camada: "municipal" }] } }, /Feriado personalizado inválido/],
    [{ ...base(), auditoria: "texto" }, /Auditoria inválida/],
    [{ ...base(), originais: null }, /sem as listas/],
    [{ ...base(), originais: [null] }, /Plantão original inválido/],
  ];
  for (const [dados, padrao] of casos) {
    assert.throws(() => lerBackup(arquivoPublico(dados)), padrao);
  }
});

test("identidade, contagens, versão e âncora são conferidas", () => {
  const dados = { originais: [], movimentacoes: [], ajustes: {}, auditoria: [] };
  assert.throws(() => lerBackup(arquivoPublico(dados, { app: "outro-app" })),
    /não é um backup do Meus Plantões/);
  assert.throws(() => lerBackup(arquivoPublico(dados, { formato: 2 })),
    /versão mais nova.*formato 2/);
  const contagemFalsa = arquivoPublico(dados);
  contagemFalsa.contagens.originais = 99;
  assert.throws(() => lerBackup(contagemFalsa), /Contagem do arquivo não bate/);

  let auditoria = registrarEventoAuditoria([],
    { id: "a", em: "2027-01-01T00:00:00Z", acao: "original", detalhe: "x" });
  auditoria = registrarEventoAuditoria(auditoria,
    { id: "b", em: "2027-01-01T01:00:00Z", acao: "movimentacao", detalhe: "y" });
  const arquivo = gerarBackup({ ...dados, auditoria }, "teste", "2027-01-01T00:00:00Z");
  assert.equal(lerBackup(arquivo).previa.auditoria, 2);
  const truncado = JSON.parse(JSON.stringify(arquivo));
  truncado.dados.auditoria = truncado.dados.auditoria.slice(0, 1);
  truncado.contagens.auditoria = 1;
  assert.throws(() => lerBackup(truncado), /âncora/);
});

test("migração preserva auditoria e nome; backup é cópia independente", () => {
  const privado = JSON.parse(JSON.stringify(backupPrivadoFicticio));
  privado.data.settings.name = "Pessoa Fictícia";
  privado.data.auditEvents = [
    { id: 1, at: "2026-12-16T10:00:00-03:00", action: "original", detail: "criou" },
    { id: 2, at: "2026-12-16T11:00:00-03:00", action: "movimentacao", detail: "extra" },
  ];
  privado.counts.auditEvents = 2;
  const { dados, previa } = lerBackup(privado);
  assert.equal(previa.auditoria, 2);
  assert.equal(previa.nome, "Pessoa Fictícia");
  assert.equal(dados.ajustes.nome, "Pessoa Fictícia");
  assert.equal(dados.auditoria[1].acao, "movimentacao");
  assert.equal(previa.auditoriaVazia, false);

  const vivos = {
    originais: [{ id: "o1", data: "2027-01-04", turno: "diurno" }],
    movimentacoes: [], ajustes: { nome: "A" }, auditoria: [],
  };
  const arquivo = gerarBackup(vivos, "teste", "2027-01-01T00:00:00Z");
  arquivo.dados.originais[0].data = "2027-01-05";
  arquivo.dados.ajustes.nome = "B";
  assert.equal(vivos.originais[0].data, "2027-01-04");
  assert.equal(vivos.ajustes.nome, "A");
});

test("nome do arquivo não colide dentro do mesmo minuto", () => {
  const a = nomeArquivoBackup(new Date(2027, 0, 1, 10, 30, 5, 1));
  const b = nomeArquivoBackup(new Date(2027, 0, 1, 10, 30, 5, 2));
  const c = nomeArquivoBackup(new Date(2027, 0, 1, 10, 30, 6, 1));
  assert.notEqual(a, b);
  assert.notEqual(a, c);
  assert.match(a, /^meus-plantoes-backup-20270101-103005-001\.json$/);
});
