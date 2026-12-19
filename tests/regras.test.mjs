import { test } from "node:test";
import assert from "node:assert/strict";
import {
  agendaEfetiva, diasDeTrabalho, movimentacoesQueContam, simular,
  avaliarDescanso, categoriaDoDia, janelaDaFolha, previsaoDaJanela,
  AJUSTES_PADRAO,
} from "../regras.js";

// Mês fictício: 10 originais, 1 cedido, 2 extras, 1 troca.
const originais = [4, 7, 10, 13, 16, 19, 22, 25, 28, 31].map((d) => ({
  id: `o${d}`, data: `2027-01-${String(d).padStart(2, "0")}`, turno: "diurno",
}));
const movimentacoes = [
  { id: "m1", tipo: "cessao", dias: [{ data: "2027-01-13", papel: "cedido" }] },
  { id: "m2", tipo: "extra", origem: "vaga_aberta", dias: [{ data: "2027-01-05", papel: "extra", turno: "diurno" }] },
  { id: "m3", tipo: "extra", origem: "cedido_colega", dias: [{ data: "2027-01-20", papel: "extra", turno: "diurno" }] },
  { id: "m4", tipo: "troca", dias: [
    { data: "2027-01-22", papel: "cedido" },
    { data: "2027-01-23", papel: "recebido", turno: "diurno" }] },
];

test("agenda efetiva: original intacta, cedido tracejado, troca roxa", () => {
  const agenda = agendaEfetiva(originais, movimentacoes);
  const efetivos = [...agenda.values()].filter((p) => p.tipo !== "cedido").length;
  assert.equal(efetivos, 11);
  assert.equal(originais.length, 10);
  assert.equal(agenda.get("2027-01-13").tipo, "cedido");
  assert.equal(agenda.get("2027-01-22").tipo, "cedido");
  assert.equal(agenda.get("2027-01-23").tipo, "troca");
  assert.equal(agenda.get("2027-01-05").tipo, "extra");
  assert.equal(agenda.get("2027-01-04").tipo, "original");
});

test("limite de 3 conta só troca e dia cedido; extra não conta", () => {
  assert.equal(movimentacoesQueContam(movimentacoes, "2027-01"), 2);
  const muitas = [...movimentacoes,
    { id: "m5", tipo: "troca", dias: [
      { data: "2027-01-25", papel: "cedido" },
      { data: "2027-01-26", papel: "recebido" }] },
    { id: "m6", tipo: "extra", dias: [{ data: "2027-01-27", papel: "extra" }] },
    { id: "m7", tipo: "extra", dias: [{ data: "2027-01-29", papel: "extra" }] },
  ];
  assert.equal(movimentacoesQueContam(muitas, "2027-01"), 3);
  const quarta = { id: "m8", tipo: "cessao", dias: [{ data: "2027-01-28", papel: "cedido" }] };
  const r = simular(originais, muitas, quarta, {});
  assert.ok(r.alertas.some((a) => a.nivel === "vermelho" && a.texto.includes("limite")));
  // Desfeita não conta.
  const desfeita = { ...quarta, desfeita: true };
  assert.equal(movimentacoesQueContam([...muitas, desfeita], "2027-01"), 3);
});

test("troca histórica só com dia recebido conta pelo mês do recebido", () => {
  const movs = [{ id: "h1", tipo: "troca", dias: [{ data: "2027-02-09", papel: "recebido" }] }];
  assert.equal(movimentacoesQueContam(movs, "2027-02"), 1);
  assert.equal(agendaEfetiva([], movs).get("2027-02-09").tipo, "troca");
});

test("descanso alerta, nunca impede: 4 seguidos é vermelho", () => {
  const orig = ["2027-02-01", "2027-02-02", "2027-02-03"]
    .map((data, i) => ({ id: `x${i}`, data, turno: "diurno" }));
  const r = simular(orig, [], { id: "c", tipo: "extra", dias: [{ data: "2027-02-04", papel: "extra" }] }, {});
  assert.ok(r.alertas.some((a) => a.nivel === "vermelho"));
});

test("padrão 2 trabalha / 1 folga repetido alerta amarelo", () => {
  const trabalho = new Set(["2027-03-01", "2027-03-02", "2027-03-04", "2027-03-05"]);
  const alertas = avaliarDescanso(trabalho, "2027-03-01", "2027-03-08", {});
  assert.ok(alertas.some((a) => a.nivel === "amarelo" && a.texto.includes("2 dias")));
});

test("24h ocupa o dia de início e o seguinte", () => {
  const agenda = agendaEfetiva([{ id: "a", data: "2027-04-10", turno: "24h" }], []);
  const trabalho = diasDeTrabalho(agenda);
  assert.ok(trabalho.has("2027-04-10") && trabalho.has("2027-04-11"));
});

test("categoria do dia: nacional e estadual como FDS, municipal como semana", () => {
  const fortaleza = { capitalUf: "CE" };
  assert.equal(categoriaDoDia("2026-09-07", fortaleza), "feriado"); // nacional, segunda
  assert.equal(categoriaDoDia("2025-03-25", fortaleza), "feriado"); // estadual, terça
  assert.equal(categoriaDoDia("2025-03-19", fortaleza), "semana"); // municipal, quarta
  assert.equal(categoriaDoDia("2026-08-15", fortaleza), "fds"); // municipal no sábado, sem dobrar
  assert.equal(categoriaDoDia("2026-03-25", { ...fortaleza, feriadoEstadualComoFds: false }), "semana");
  assert.equal(categoriaDoDia("2025-03-19", { ...fortaleza, feriadoMunicipalComoFds: true }), "feriado");
});

test("janela da folha padrão 21 a 20, configurável", () => {
  assert.deepEqual(janelaDaFolha("2026-12-25", {}),
    { inicio: "2026-12-21", fim: "2027-01-20" });
  assert.deepEqual(janelaDaFolha("2027-01-10", {}),
    { inicio: "2026-12-21", fim: "2027-01-20" });
  assert.deepEqual(janelaDaFolha("2027-01-21", {}),
    { inicio: "2027-01-21", fim: "2027-02-20" });
  assert.deepEqual(janelaDaFolha("2027-03-15", { janelaInicioDia: 1, janelaFimDia: 31 }),
    { inicio: "2027-03-01", fim: "2027-03-31" });
});

test("previsão: sem taxa mostra horas e valor incompleto; com taxa fecha", () => {
  const orig = [
    { id: "1", data: "2027-01-04", turno: "diurno" }, // segunda, semana
    { id: "2", data: "2027-01-09", turno: "diurno" }, // sábado, FDS
    { id: "3", data: "2027-01-11", turno: "noturno" }, // segunda, noite
  ];
  const semTaxa = previsaoDaJanela(orig, [], { capitalUf: "CE" }, "2027-01-10");
  assert.equal(semTaxa.plantoes, 3);
  assert.equal(semTaxa.categorias.diurnaSemana.horas, 12);
  assert.equal(semTaxa.categorias.diurnaFds.horas, 12);
  assert.equal(semTaxa.categorias.noturnaSemana.horas, 12);
  assert.equal(semTaxa.temTaxaFaltando, true);
  assert.equal(semTaxa.categorias.diurnaSemana.valorCentavos, null);

  const comTaxa = previsaoDaJanela(orig, [], {
    capitalUf: "CE",
    taxaDiurnaSemanaCentavos: 1000, // R$ 10/h fictício
    taxaDiurnaFdsCentavos: 1500,
    taxaNoturnaSemanaCentavos: 1200,
    taxaNoturnaFdsCentavos: 1800,
  }, "2027-01-10");
  assert.equal(comTaxa.temTaxaFaltando, false);
  assert.equal(comTaxa.totalCentavos, 12 * 1000 + 12 * 1500 + 12 * 1200);
});

test("taxas nascem em branco e janela nasce 21-20", () => {
  assert.equal(AJUSTES_PADRAO.taxaDiurnaSemanaCentavos, null);
  assert.equal(AJUSTES_PADRAO.taxaNoturnaFdsCentavos, null);
  assert.equal(AJUSTES_PADRAO.janelaInicioDia, 21);
  assert.equal(AJUSTES_PADRAO.janelaFimDia, 20);
  assert.equal(AJUSTES_PADRAO.limiteMovimentacoesMes, 3);
});
