import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  registrarEventoAuditoria, verificarAuditoria, sanitizarAuditoria,
  diferencaAuditoria, buscarAuditoria, aplicarRetencaoAuditoria,
  RETENCAO_AUDITORIA, AUDITORIA_POR_PAGINA, formatarInstanteFortaleza,
} from "../extras.js";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8") + readFileSync(new URL("../componentes.js", import.meta.url), "utf8");

test("auditoria detalhada: quem quando antes depois origem versão ambiente", () => {
  for (const campo of ["quem:", "quando:", "antes:", "depois:", "origem:", "versao: VERSAO", "ambiente: ambienteAuditoria()"])
    assert.ok(app.includes(campo), campo);
  assert.match(app, /busca-auditoria/);
  assert.match(app, /btn-mais-auditoria/);
  assert.equal(AUDITORIA_POR_PAGINA, 20);
});

test("auditoria não registra valor de taxa, só o campo", () => {
  const limpo = sanitizarAuditoria({ taxaDiurnaSemanaCentavos: 12345, nome: "A" });
  assert.equal(limpo.taxaDiurnaSemanaCentavos, "[valor não registrado na auditoria]");
  assert.equal(limpo.nome, "A");
  const d = diferencaAuditoria(
    { originais: [], movimentacoes: [], ajustes: { taxaDiurnaSemanaCentavos: 1 } },
    { originais: [{ id: "1", data: "2027-01-01", turno: "diurno" }], movimentacoes: [], ajustes: { taxaDiurnaSemanaCentavos: 2 } });
  assert.equal(d.originais.adicionados.total, 1);
  assert.match(JSON.stringify(d), /valor não registrado/);
  assert.doesNotMatch(JSON.stringify(d.ajustes), /:2|:1/);
});

test("busca na auditoria sem acento, recente primeiro", () => {
  let lista = [];
  lista = registrarEventoAuditoria(lista, { id: "a", em: "2026-12-28T00:00:00Z", acao: "movimentacao", detalhe: "troca", quem: { nome: "João" }, origem: "calendario" });
  lista = registrarEventoAuditoria(lista, { id: "b", em: "2026-12-28T01:00:00Z", acao: "original", detalhe: "2027-01-01", quem: { nome: "Maria" }, origem: "detalhe-do-dia" });
  assert.equal(buscarAuditoria(lista, "joao")[0].id, "a");
  assert.equal(buscarAuditoria(lista, "")[0].id, "b");
  assert.equal(buscarAuditoria(lista, "inexistente").length, 0);
});

test("retenção poda com marco e cadeia continua íntegra", () => {
  let lista = [];
  for (let i = 0; i < 6; i++)
    lista = registrarEventoAuditoria(lista, { id: String(i), em: `2026-12-2${i}T00:00:00Z`, acao: "original", detalhe: String(i) });
  const podada = aplicarRetencaoAuditoria(lista, { maxEventos: 3, maxDias: 99999, agora: "2026-12-28T00:00:00Z" });
  assert.equal(podada[0].acao, "retencao-auditoria");
  assert.equal(podada[0].retencao.removidos, 3);
  assert.equal(podada.length, 4);
  assert.equal(verificarAuditoria(podada).integra, true);
  const adulterada = podada.map((e, i) => i === 0 ? { ...e, detalhe: "outro" } : e);
  assert.equal(verificarAuditoria(adulterada).integra, false);
  assert.deepEqual(RETENCAO_AUDITORIA, { maxEventos: 2000, maxDias: 1825 });
});

test("hora da auditoria em Fortaleza, dia/mês/ano 24h, sem futuro", () => {
  assert.equal(formatarInstanteFortaleza("2026-12-28T18:16:23.000Z"), "28/12/2026 15:16:23");
  assert.equal(formatarInstanteFortaleza("2026-01-01T02:00:00.000Z"), "31/12/2025 23:00:00");
  assert.match(app, /formatarInstanteFortaleza\(e\.quando\?\.em \|\| e\.em\)/);
  assert.match(app, /fortaleza: formatarInstanteFortaleza/);
  assert.doesNotMatch(app, /String\(e\.em\)\.slice\(0, 16\)/);
  assert.match(app, /return `\$\{d\}\/\$\{m\}\/\$\{a\}`/);
});
