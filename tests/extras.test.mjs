import { test } from "node:test";
import assert from "node:assert/strict";
import {
  gerarIcs, conferirDemonstrativo, registrarEventoAuditoria,
  verificarAuditoria, sugerirDiasVizinhos,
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
