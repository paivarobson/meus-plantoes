import { test } from "node:test";
import assert from "node:assert/strict";
import {
  agendaEfetiva, detectarConflitosAgenda, diasDeTrabalho, rotuloTipoDia,
  movimentacoesQueContam, simular, avaliarDescanso, categoriaDoDia,
  janelaDaFolha, horasDoTurno, previsaoDaJanela, somarDias,
  AJUSTES_PADRAO, horaNoQuadro, horaCompletaTurno, classeVisualDia, ehDiaDeTroca,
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

test("rótulo: dia original de troca é Folga, símbolo só no canto, cessão sozinha é Cedido (D84)", () => {
  const agenda = agendaEfetiva(originais, movimentacoes);
  assert.equal(rotuloTipoDia(agenda.get("2027-01-22")), "Folga");
  assert.equal(rotuloTipoDia(agenda.get("2027-01-23")), "Troca");
  assert.equal(rotuloTipoDia(agenda.get("2027-01-13")), "Cedido");
  // Tipo interno igual: nenhum dos dois conta como trabalho.
  const trabalho = diasDeTrabalho(agenda);
  assert.equal(trabalho.has("2027-01-22"), false);
  assert.equal(trabalho.has("2027-01-13"), false);
  assert.equal(trabalho.has("2027-01-23"), true);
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
  const recorte = ({ inicio, fim }) => ({ inicio, fim });
  assert.deepEqual(recorte(janelaDaFolha("2026-12-25", {})),
    { inicio: "2026-12-21", fim: "2027-01-20" });
  assert.deepEqual(recorte(janelaDaFolha("2027-01-10", {})),
    { inicio: "2026-12-21", fim: "2027-01-20" });
  assert.deepEqual(recorte(janelaDaFolha("2027-01-21", {})),
    { inicio: "2027-01-21", fim: "2027-02-20" });
  assert.deepEqual(recorte(janelaDaFolha("2027-03-15", { janelaInicioDia: 1, janelaFimDia: 31 })),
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

test("agenda: duplicidade e conflito não somem com a original rosa", () => {
  const orig = [
    { id: "o1", data: "2027-01-04", turno: "diurno" },
    { id: "o2", data: "2027-01-04", turno: "noturno" },
    { id: "o3", data: "2027-01-07", turno: "diurno" },
  ];
  const extraSobre = { id: "m1", tipo: "extra", origem: "vaga_aberta",
    dias: [{ data: "2027-01-07", papel: "extra", turno: "noturno" }] };
  const agenda = agendaEfetiva(orig, [extraSobre]);
  // Vale a primeira original; a duplicada vira conflito, não sobrescreve.
  assert.equal(agenda.get("2027-01-04").turno, "diurno");
  assert.equal(agenda.get("2027-01-04").conflitos[0].codigo, "original-duplicado");
  // Extra sobre original: a rosa continua e o conflito fica registrado.
  assert.equal(agenda.get("2027-01-07").tipo, "original");
  assert.equal(agenda.get("2027-01-07").conflitos[0].codigo, "trabalho-sobre-original");
  assert.equal(detectarConflitosAgenda(orig, [extraSobre]).length, 2);
  // Simular a candidata avisa o conflito antes de gravar.
  const r = simular(orig, [], extraSobre, {});
  assert.ok(r.alertas.some((a) => a.codigo === "trabalho-sobre-original"));
});

test("agenda: cessão sem original não cria fantasma e ordem não decide", () => {
  const orig = [{ id: "o1", data: "2027-01-04", turno: "diurno" }];
  const cessaoOrfa = { id: "m1", tipo: "cessao", dias: [{ data: "2027-01-05", papel: "cedido" }] };
  const agenda = agendaEfetiva(orig, [cessaoOrfa]);
  assert.equal(agenda.has("2027-01-05"), false);
  assert.equal(agenda.conflitos[0].codigo, "cessao-sem-original");

  const cessao = { id: "m2", tipo: "cessao", dias: [{ data: "2027-01-04", papel: "cedido" }] };
  const extra = { id: "m3", tipo: "extra", origem: "vaga_aberta",
    dias: [{ data: "2027-01-04", papel: "extra", turno: "diurno" }] };
  for (const ordem of [[cessao, extra], [extra, cessao]]) {
    const a = agendaEfetiva(orig, ordem);
    assert.equal(a.get("2027-01-04").tipo, "cedido");
    assert.equal(a.get("2027-01-04").original.turno, "diurno");
    assert.ok(a.conflitos.some((c) => c.codigo === "trabalho-sobre-cedido"));
  }
});

test("descanso: padrão 2/1 gera um alerta só, sem duplicar sequências", () => {
  const trabalho = new Set(["2027-03-01", "2027-03-02", "2027-03-04", "2027-03-05"]);
  const alertas = avaliarDescanso(trabalho, "2027-03-01", "2027-03-08", {});
  assert.equal(alertas.length, 1);
  assert.match(alertas[0].texto, /Padrão cansativo/);
});

test("simular separa alerta preexistente do causado pela candidata", () => {
  const orig = ["2027-02-01", "2027-02-02", "2027-02-03", "2027-02-04"]
    .map((data, i) => ({ id: `x${i}`, data, turno: "diurno" }));
  const candidata = { id: "c", tipo: "extra", origem: "vaga_aberta",
    dias: [{ data: "2027-02-07", papel: "extra", turno: "diurno" }] };
  const r = simular(orig, [], candidata, {});
  assert.equal(r.alertas.length, 0);
  assert.ok(r.alertasPreexistentes.some((a) => a.nivel === "vermelho"));
});

test("troca na virada do mês explica em qual mês conta", () => {
  const orig = [{ id: "o1", data: "2027-01-31", turno: "diurno" }];
  const troca = { id: "t1", tipo: "troca", dias: [
    { data: "2027-01-31", papel: "cedido" },
    { data: "2027-02-01", papel: "recebido", turno: "diurno" }] };
  assert.equal(movimentacoesQueContam([troca], "2027-01"), 1);
  assert.equal(movimentacoesQueContam([troca], "2027-02"), 0);
  const r = simular(orig, [], troca, {});
  assert.match(r.explicacaoLimite, /conta em 2027-01/);
  assert.ok(r.alertas.some((a) => a.texto.includes("mês do dia cedido")));
});

test("janela: toda data em exatamente uma janela e navegação avança", () => {
  const configs = [
    { janelaInicioDia: 21, janelaFimDia: 20 },
    { janelaInicioDia: 25, janelaFimDia: 20 },
    { janelaInicioDia: 31, janelaFimDia: 20 },
    { janelaInicioDia: 30, janelaFimDia: 31 },
    { janelaInicioDia: 1, janelaFimDia: 20 },
    { janelaInicioDia: 1, janelaFimDia: 31 },
    { janelaInicioDia: 29, janelaFimDia: 28 },
  ];
  for (const cfg of configs) {
    let data = "2027-01-01";
    for (let i = 0; i < 800; i++) {
      const j = janelaDaFolha(data, cfg);
      assert.ok(j.inicio <= data && data <= j.fim, `${data} fora de ${j.inicio}..${j.fim}`);
      const seguinte = janelaDaFolha(somarDias(j.fim, 1), cfg);
      assert.equal(seguinte.inicio, somarDias(j.fim, 1));
      assert.ok(seguinte.fim > j.fim);
      const anterior = janelaDaFolha(somarDias(j.inicio, -1), cfg);
      assert.equal(anterior.fim, somarDias(j.inicio, -1));
      data = somarDias(data, 1);
    }
  }
  // Fim nominal que não fecha a conta é ajustado e sinalizado.
  const ajustada = janelaDaFolha("2027-01-26", { janelaInicioDia: 25, janelaFimDia: 20 });
  assert.deepEqual([ajustada.inicio, ajustada.fim, ajustada.fimAjustado],
    ["2027-01-25", "2027-02-24", true]);
  assert.equal(janelaDaFolha("2027-01-25", { janelaInicioDia: 1, janelaFimDia: 20 }).inicio,
    "2027-01-01");
});

test("previsão rateia noturno de sexta e 24h no fim da janela", () => {
  const taxas = {
    capitalUf: "CE",
    taxaDiurnaSemanaCentavos: 1000, taxaDiurnaFdsCentavos: 1000,
    taxaNoturnaSemanaCentavos: 1000, taxaNoturnaFdsCentavos: 1000,
  };
  // 2027-01-08 é sexta: noturno 19h-07h = 5h semana + 7h sábado.
  const sexta = previsaoDaJanela(
    [{ id: "1", data: "2027-01-08", turno: "noturno" }], [], taxas, "2027-01-10");
  assert.equal(sexta.categorias.noturnaSemana.horas, 5);
  assert.equal(sexta.categorias.noturnaFds.horas, 7);
  // 24h no último dia da janela (20/01): a parte do dia 21 fica fora.
  const fimJanela = previsaoDaJanela(
    [{ id: "1", data: "2027-01-20", turno: "24h" }], [], taxas, "2027-01-10");
  const horasJanela = Object.values(fimJanela.categorias).reduce((s, c) => s + c.horas, 0);
  assert.equal(horasJanela, 17); // 07h de 20/01 até 00h de 21/01
  const seguinte = previsaoDaJanela(
    [{ id: "1", data: "2027-01-20", turno: "24h" }], [], taxas, "2027-01-25");
  const horasSeguinte = Object.values(seguinte.categorias).reduce((s, c) => s + c.horas, 0);
  assert.equal(horasSeguinte, 7);
});

test("24h soma 24h, horário igual ou inválido e taxa inválida não fecham total", () => {
  const curto = { inicioDiurno: "07:00", fimDiurno: "13:00" };
  const h = horasDoTurno("24h", curto);
  assert.equal(h.diurnas + h.noturnas, 24);
  assert.equal(horasDoTurno("diurno", { inicioDiurno: "07:00", fimDiurno: "07:00" }).invalido, true);
  assert.equal(horasDoTurno("madrugada", {}).invalido, true);

  const orig = [{ id: "1", data: "2027-01-04", turno: "diurno" }];
  const taxaNegativa = previsaoDaJanela(orig, [], {
    taxaDiurnaSemanaCentavos: -100, taxaDiurnaFdsCentavos: 1000,
    taxaNoturnaSemanaCentavos: 1000, taxaNoturnaFdsCentavos: 1000,
  }, "2027-01-10");
  assert.equal(taxaNegativa.totalCentavos, null);
  assert.equal(taxaNegativa.temTaxaInvalida, true);

  const horarioRuim = previsaoDaJanela(orig, [],
    { inicioDiurno: "25:00", taxaDiurnaSemanaCentavos: 1000 }, "2027-01-10");
  assert.equal(horarioRuim.totalCentavos, null);
  assert.equal(horarioRuim.temHorarioInvalido, true);
  assert.ok(horarioRuim.erros.length > 0);
});

test("horário padrão implícito, hora só fora do padrão (D95)", () => {
  assert.equal(horaNoQuadro("diurno", {}), "");
  assert.equal(horaNoQuadro("noturno", {}), "");
  assert.equal(horaNoQuadro("24h", {}), "24h");
  assert.equal(horaNoQuadro("diurno", { inicioDiurno: "08:00", fimDiurno: "20:00" }), "8h–20h");
  assert.equal(horaNoQuadro("noturno", { inicioNoturno: "18:30", fimNoturno: "06:30" }), "18h30–6h30");
  assert.equal(horaCompletaTurno("diurno", {}), "Diurno");
  assert.equal(horaCompletaTurno("noturno", {}), "Noturno");
  assert.equal(horaCompletaTurno("24h", {}), "24h");
  assert.equal(horaCompletaTurno("diurno", { inicioDiurno: "08:00", fimDiurno: "20:00" }), "Diurno 08:00–20:00");
  assert.equal(horaCompletaTurno("noturno", { inicioNoturno: "18:30", fimNoturno: "06:30" }), "Noturno 18:30–06:30");
  assert.equal(horaCompletaTurno("24h", { inicioDiurno: "08:00" }), "24h, 08:00 às 08:00 do dia seguinte");
});

test("trocado separado de cedido, marquinha nos dois dias da troca (D43)", () => {
  const agenda = agendaEfetiva(
    [{ id: "o1", data: "2027-01-04", turno: "diurno" },
     { id: "o2", data: "2027-01-07", turno: "diurno" }],
    [{ id: "m1", tipo: "troca", dias: [
        { data: "2027-01-04", papel: "cedido" },
        { data: "2027-01-05", papel: "recebido", turno: "diurno" }] },
     { id: "m2", tipo: "cessao", dias: [{ data: "2027-01-07", papel: "cedido" }] }]);
  assert.equal(classeVisualDia(agenda.get("2027-01-04")), "trocado");
  assert.equal(classeVisualDia(agenda.get("2027-01-07")), "cedido");
  assert.equal(classeVisualDia(agenda.get("2027-01-05")), "troca");
  assert.equal(ehDiaDeTroca(agenda.get("2027-01-04")), true);
  assert.equal(ehDiaDeTroca(agenda.get("2027-01-05")), true);
  assert.equal(ehDiaDeTroca(agenda.get("2027-01-07")), false);
});

test("folga de troca: símbolo abaixo da descrição, legenda coerente, sem canto (D84/D91)", async () => {
  const { readFile } = await import("node:fs/promises");
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  assert.equal((app.match(/>Folga por troca<\/span>/g) || []).length, 1); assert.doesNotMatch(app, /Folga ⇄/); assert.match(app, /troca-marca/);
  // Símbolo nasce depois do rótulo do quadro, nunca antes do número
  // nem absoluto no canto; um só por dia da troca.
  const celula = app.slice(app.indexOf("const marcaTroca"), app.indexOf("corpo = `<div class=\"grade\""));
  assert.ok(celula.indexOf('class="numero"') < celula.indexOf('class="rotulo">${rotuloDia'));
  assert.ok(celula.indexOf('class="rotulo">${rotuloDia') < celula.indexOf(": marcaTroca}"));
  assert.doesNotMatch(css, /\.troca-marca\{[^}]*position:absolute/);
  assert.match(css, /\.dia \.troca-marca\{display:block;[^}]*font-size:14px;[^}]*text-align:center/);
  assert.match(css, /--troca-marca:#1e5c1e/);
  // Com horário fora do padrão, símbolo na linha do horário, sem
  // estourar a altura uniforme do quadro.
  assert.match(app, /troca-marca-inline/);
  // Legenda coerente com o quadro: amostra de Troca e de Folga por
  // troca levam o mesmo ⇄ centralizado, texto sem duplicar símbolo.
  assert.match(app, /<i class="amostra troca" aria-hidden="true">⇄<\/i>Troca/);
  assert.match(app, /<i class="amostra trocado" aria-hidden="true">⇄<\/i>Folga por troca/);
  assert.match(css, /\.legenda \.amostra\.troca,\.legenda \.amostra\.trocado\{display:inline-flex;align-items:center;justify-content:center/);
  // Leitor de tela ouve o vínculo, não só Folga.
  assert.match(app, /classeVisualDia\(p\) === "trocado" \? "Folga por troca"/);
  assert.doesNotMatch(app, /Trocado/);
  assert.equal((app.match(/descricaoCurtaTroca\(\{ folga: true/g) || []).length, 1); // detalhe único enxuto (D94), também na simulação
  assert.match(css, /\.dia\.trocado\{background:var\(--folga\);border:1px dashed/); assert.match(css, /padding:5px 1px 3px;color:var\(--texto\)/);
  assert.match(css, /--folga: #d3e9c8/);
});

test("detalhe do dia compacto componentizado, projeção explicada (D90)", async () => {
  const { readFile } = await import("node:fs/promises");
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(app, /dia-detalhe-topo/); assert.match(app, /dia-selo/);
  assert.match(app, /Projeção pela escala padrão\. Ainda não é plantão registrado\./);
  assert.match(app, /class="dia-acoes"/); assert.match(css, /\.dia-campos\{display:grid/);
  for (const id of ["acao-turno","acao-original","acao-origem","acao-colega","acao-extra","acao-troca"]) assert.match(app, new RegExp(`id="${id}"`));
});
