import { test } from "node:test";
import assert from "node:assert/strict";
import {
  gerarIcs, conferirDemonstrativo, registrarEventoAuditoria,
  verificarAuditoria, ancoraAuditoria, hashEvento, sugerirDiasVizinhos,
  TOLERANCIA_HORAS_DEMONSTRATIVO,
} from "../extras.js";

const ajustes = {
  capitalUf: "CE",
  taxaDiurnaSemanaCentavos: 2748,
  taxaDiurnaFdsCentavos: 3004,
  taxaNoturnaSemanaCentavos: 3298,
  taxaNoturnaFdsCentavos: 3604,
  janelaInicioDia: 21,
  janelaFimDia: 20,
};

test("ics: plantão diurno, 24h termina no dia seguinte, cedido fora", () => {
  const originais = [
    { id: "1", data: "2026-12-21", turno: "diurno" },
    { id: "2", data: "2026-12-24", turno: "24h" },
    { id: "3", data: "2026-12-28", turno: "diurno" },
  ];
  const movs = [{
    id: "m1", tipo: "cessao", desfeita: false,
    dias: [{ data: "2026-12-28", papel: "cedido", turno: "diurno" }],
  }];
  const ics = gerarIcs(originais, movs, ajustes, "2026-12-18T22:42:00.000Z");
  assert.match(ics, /DTSTART:20261221T070000/);
  assert.match(ics, /DTEND:20261221T190000/);
  assert.match(ics, /DTSTART:20261224T070000/);
  assert.match(ics, /DTEND:20261225T070000/);
  assert.doesNotMatch(ics, /20261228/);
  assert.match(ics, /BEGIN:VCALENDAR/);
});

test("demonstrativo: confere e aponta diferença em horas e valor", () => {
  const originais = [{ id: "1", data: "2026-12-21", turno: "diurno" }]; // segunda
  const ok = conferirDemonstrativo(originais, [], ajustes, "2026-12-21",
    { diurnaSemana: 12, diurnaFds: 0, noturnaSemana: 0, noturnaFds: 0 });
  assert.equal(ok.confere, true);
  const dif = conferirDemonstrativo(originais, [], ajustes, "2026-12-21",
    { diurnaSemana: 0, diurnaFds: 0, noturnaSemana: 0, noturnaFds: 0 });
  assert.equal(dif.confere, false);
  assert.equal(dif.categorias.diurnaSemana.diferencaHoras, -12);
  assert.equal(dif.diferencaValorCentavos, -12 * 2748);
});

test("auditoria encadeada verifica e detecta adulteração", () => {
  let lista = [];
  lista = registrarEventoAuditoria(lista, { id: "a", em: "2026-12-18T00:00:00Z", acao: "original", detalhe: "2026-12-21" });
  lista = registrarEventoAuditoria(lista, { id: "b", em: "2026-12-18T01:00:00Z", acao: "movimentacao", detalhe: "extra" });
  assert.equal(verificarAuditoria(lista).integra, true);
  const adulterada = lista.map((e, i) => i === 0 ? { ...e, detalhe: "outro" } : e);
  const r = verificarAuditoria(adulterada);
  assert.equal(r.integra, false);
  assert.equal(r.quebrouEm, 0);
});

test("sugestão de dia vizinho melhor para extra", () => {
  // Trabalha 21, 22 e 23; extra no 24 faria 4 seguidos (vermelho).
  const originais = [21, 22, 23].map((d) => ({ id: String(d), data: `2026-12-${d}`, turno: "diurno" }));
  const candidata = {
    id: "x", tipo: "extra", desfeita: false,
    dias: [{ data: "2026-12-24", papel: "extra", turno: "diurno" }],
  };
  const sugestoes = sugerirDiasVizinhos(originais, [], candidata, ajustes);
  assert.ok(sugestoes.length > 0);
  assert.ok(sugestoes.every((s) => s.data !== "2026-12-24"));
});

test("ics segue a virada das horas e grava o fuso em UTC", () => {
  const orig = [{ id: "1", data: "2026-12-21", turno: "diurno" }];
  // Diurno 19h-07h termina no dia seguinte, nunca antes de começar.
  const virada = gerarIcs(orig, [],
    { ...ajustes, inicioDiurno: "19:00", fimDiurno: "07:00" }, "2026-12-18T00:00:00Z");
  assert.match(virada, /DTSTART:20261221T190000/);
  assert.match(virada, /DTEND:20261222T070000/);
  // Noturno 01h-13h termina no mesmo dia (não vira evento de 36h).
  const noturno = gerarIcs([{ id: "1", data: "2026-12-21", turno: "noturno" }], [],
    { ...ajustes, inicioNoturno: "01:00", fimNoturno: "13:00" }, "2026-12-18T00:00:00Z");
  assert.match(noturno, /DTSTART:20261221T010000/);
  assert.match(noturno, /DTEND:20261221T130000/);
  // Com fuso, 07h em Fortaleza (UTC-3) sai 10h UTC com Z.
  const comFuso = gerarIcs(orig, [], ajustes, "2026-12-18T00:00:00Z",
    { fusoHorario: "America/Fortaleza" });
  assert.match(comFuso, /DTSTART:20261221T100000Z/);
  assert.match(comFuso, /DTEND:20261221T220000Z/);
  assert.throws(() => gerarIcs(orig, [],
    { ...ajustes, inicioDiurno: "07:00", fimDiurno: "07:00" }, "2026-12-18T00:00:00Z"),
    /inválido/);
});

test("demonstrativo recusa hora inválida e declara a tolerância", () => {
  const originais = [{ id: "1", data: "2026-12-21", turno: "diurno" }];
  for (const ruim of [-1, Infinity, NaN, "abc"]) {
    const r = conferirDemonstrativo(originais, [], ajustes, "2026-12-21",
      { diurnaSemana: ruim, diurnaFds: 0, noturnaSemana: 0, noturnaFds: 0 });
    assert.equal(r.valido, false, String(ruim));
    assert.equal(r.confere, false);
    assert.equal(r.diferencaValorCentavos, null);
    assert.ok(r.erros.some((e) => e.includes("Diurna, semana")));
  }
  const dentro = conferirDemonstrativo(originais, [], ajustes, "2026-12-21",
    { diurnaSemana: 12.004, diurnaFds: 0, noturnaSemana: 0, noturnaFds: 0 });
  assert.equal(dentro.confere, true);
  assert.equal(dentro.toleranciaHoras, TOLERANCIA_HORAS_DEMONSTRATIVO);
  assert.equal(dentro.categorias.diurnaSemana.diferencaHoras, 0.004);
  const fora = conferirDemonstrativo(originais, [], ajustes, "2026-12-21",
    { diurnaSemana: "12,5", diurnaFds: 0, noturnaSemana: 0, noturnaFds: 0 });
  assert.equal(fora.confere, false);
  assert.equal(fora.categorias.diurnaSemana.digitado, 12.5);
});

test("auditoria: hash cobre o evento inteiro e âncora pega truncamento", () => {
  let lista = [];
  lista = registrarEventoAuditoria(lista,
    { id: "a", em: "2026-12-18T00:00:00Z", acao: "original", detalhe: "x", extra: 1 });
  lista = registrarEventoAuditoria(lista,
    { id: "b", em: "2026-12-18T01:00:00Z", acao: "movimentacao", detalhe: "y" });
  const ancora = ancoraAuditoria(lista);
  assert.equal(verificarAuditoria(lista, ancora).provaCompleta, true);
  // Alterar campo fora dos quatro clássicos quebra a cadeia.
  const adulterada = lista.map((e, i) => i === 0 ? { ...e, extra: 2 } : e);
  assert.equal(verificarAuditoria(adulterada).integra, false);
  // Apagar o último: a cadeia sozinha não percebe (prova incompleta),
  // mas a âncora guardada fora da lista percebe.
  const truncada = lista.slice(0, 1);
  assert.equal(verificarAuditoria(truncada).integra, true);
  assert.equal(verificarAuditoria(truncada).provaCompleta, false);
  assert.equal(verificarAuditoria(truncada, ancora).integra, false);
  assert.equal(verificarAuditoria(truncada, ancora).ancoraConfere, false);
});

test("auditoria antiga sem versaoHash continua conferindo", () => {
  const antigo = { id: "a", em: "2026-12-18T00:00:00Z", acao: "original",
    detalhe: "x", anterior: "inicio" };
  antigo.hash = hashEvento(antigo, "inicio");
  const lista = registrarEventoAuditoria([antigo],
    { id: "b", em: "2026-12-18T01:00:00Z", acao: "movimentacao", detalhe: "y" });
  assert.equal(verificarAuditoria(lista).integra, true);
});

test("sugestão nunca sugere a segunda metade do 24h", () => {
  // 24h no dia 21 ocupa 21 e 22; extra no 23 forma sequência longa.
  const originais = [
    { id: "1", data: "2026-12-21", turno: "24h" },
    { id: "2", data: "2026-12-23", turno: "diurno" },
    { id: "3", data: "2026-12-24", turno: "diurno" },
  ];
  const candidata = { id: "x", tipo: "extra", origem: "vaga_aberta", desfeita: false,
    dias: [{ data: "2026-12-25", papel: "extra", turno: "diurno" }] };
  const sugestoes = sugerirDiasVizinhos(originais, [], candidata, ajustes);
  assert.ok(sugestoes.every((s) => s.data !== "2026-12-22"));
});
