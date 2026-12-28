import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { versaoExibida } from "../componentes.js";
import { NOVIDADES, agruparNovidadesPorData, versaoExibidaRegistrada } from "../novidades.js";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const versao = app.match(/const VERSAO = "([^"]+)"/)[1];

test("versão interna completa, exibida sem hora com identificador", () => {
  assert.match(versao, /^\d+\.\d+\.\d{8}\.\d{4}\.\d+$/);
  assert.equal(versaoExibida("1.35.20261228.1549.48"), "1.35.20261228.48");
  assert.equal(versaoExibidaRegistrada(versao), versaoExibida(versao));
  assert.doesNotMatch(versaoExibidaRegistrada(versao), /\.1549\./);
});

test("todas as Novidades exibem sem hora, sequência cronológica do dia", () => {
  const dias = agruparNovidadesPorData(NOVIDADES);
  for (const dia of dias) {
    const seqs = dia.versoes.map((v) => Number(v.exibida.split(".").at(-1)));
    assert.deepEqual(seqs, seqs.map((_, i) => dia.versoes.length - i), dia.data);
    for (const v of dia.versoes) {
      assert.match(v.exibida, /^\d+\.\d+\.\d{8}\.\d+$/, v.versao);
      assert.equal(versaoExibidaRegistrada(v.versao), v.exibida);
    }
  }
  const hoje = dias[0].versoes;
  assert.equal(hoje[0].exibida, "1.35.20261228.48");
  assert.equal(hoje.at(-1).exibida, "1.11.20261228.1");
  assert.equal(versaoExibidaRegistrada("1.34.20261228.1524"), "1.34.20261228.47");
  assert.equal(versaoExibidaRegistrada("1.0 a 1.7 de 18/12/2026"), "1.7.20261218.1");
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
