import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { versaoExibida } from "../componentes.js";
import { NOVIDADES, listarNovidades, versaoExibidaRegistrada } from "../novidades.js";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const versao = app.match(/const VERSAO = "([^"]+)"/)[1];

test("versão interna completa, exibida sem hora com identificador", () => {
  assert.match(versao, /^\d+\.\d+\.\d{8}\.\d{4}\.\d+$/);
  assert.equal(versaoExibida("1.35.20261228.1549.48"), "1.35.20261228.48");
  assert.equal(versaoExibidaRegistrada(versao), versaoExibida(versao));
  assert.doesNotMatch(versaoExibidaRegistrada(versao), /\.1601\./);
});

test("todas as Novidades exibem sem hora, sequência cronológica do dia", () => {
  const versoes = listarNovidades(NOVIDADES);
  const porDia = {};
  for (const v of versoes) (porDia[v.data] ??= []).push(v);
  for (const [data, doDia] of Object.entries(porDia)) {
    const seqs = doDia.map((v) => Number(v.exibida.split(".").at(-1)));
    // Sequência cronológica do dia; versão só interna ou só de
    // administrador conta na sequência sem aparecer para o perfil
    // comum, então pode haver salto no que o perfil comum vê.
    assert.deepEqual(seqs, [...seqs].sort((a, b) => b - a), data);
    assert.equal(new Set(seqs).size, seqs.length, data);
    for (const v of doDia) {
      assert.match(v.exibida, /^\d+\.\d+\.\d{8}\.\d+$/, v.versao);
      assert.equal(versaoExibidaRegistrada(v.versao), v.exibida);
    }
  }
  const hoje = porDia["29/12/2026"];
  assert.equal(hoje[0].exibida, "1.44.20261229.4");
  // Salto antigo no identificador gravado não vaza para a tela:
  // a sequência registrada do dia renumera retroativo (D105).
  assert.equal(versaoExibida("1.43.20261228.2030.80", 77), "1.43.20261228.77");
  assert.equal(versaoExibidaRegistrada("1.43.20261228.2030.80"), "1.43.20261228.77");
  assert.equal(versaoExibidaRegistrada("1.43.20261228.1802.70"), "1.43.20261228.67");
  // Cada data começa em 1: dias anteriores também. Versão só de
  // administrador conta na sequência sem aparecer ao perfil comum.
  const primeiraPorData = {};
  for (const n of [...NOVIDADES].reverse()) primeiraPorData[n.data] ??= n.versao;
  for (const [data, v] of Object.entries(primeiraPorData))
    assert.equal(versaoExibidaRegistrada(v).split(".").at(-1), "1", data);
  assert.equal(hoje.at(-1).exibida, "1.44.20261229.1");
  assert.equal(porDia["28/12/2026"].at(-1).exibida, "1.11.20261228.1");
  assert.equal(versaoExibidaRegistrada("1.34.20261228.1524"), "1.34.20261228.47");
  assert.equal(versaoExibidaRegistrada("1.0.20261218.2210"), "1.0.20261218.1");
  assert.equal(versaoExibidaRegistrada("1.7.20261218.2313"), "1.7.20261218.14");
  assert.equal(versaoExibidaRegistrada("1.9.20261219.0639"), "1.9.20261219.2");
  assert.equal(versaoExibidaRegistrada("1.11.20261226.2048"), "1.11.20261226.4");
  // Nenhuma entrada agrupada: toda Novidade é uma versão real.
  for (const n of NOVIDADES) assert.match(n.versao, /^\d+\.\d+\.\d{8}\.\d{4}(\.\d+)?$/, n.versao);
  const porData = {};
  for (const n of NOVIDADES) porData[n.data] = (porData[n.data] || 0) + 1;
  assert.deepEqual(porData, { "30/12/2026": 1, "29/12/2026": 5, "28/12/2026": 82, "26/12/2026": 4, "19/12/2026": 2, "18/12/2026": 14 });
});

test("tela usa exibida; registro interno continua completo", () => {
  assert.match(app, /versao-app"\)\.textContent = versaoExibidaRegistrada\(VERSAO\)/);
  assert.match(app, /Versão \$\{esc\(v\.exibida\)\}/);
  assert.match(app, /versaoExibidaRegistrada\(e\.versao\)/);
  assert.match(app, /versão \$\{versaoExibidaRegistrada\(VERSAO\)\}/);
  // Servidor, auditoria, backup e feedback gravam a interna completa.
  assert.match(app, /versaoGravacao: VERSAO/);
  assert.match(app, /gerarBackup\(estado\.dados, VERSAO/);
  assert.doesNotMatch(app, /textContent = VERSAO/);
});
