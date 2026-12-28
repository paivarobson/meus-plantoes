import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NOVIDADES, agruparNovidadesPorData, mesclarNovidades } from "../novidades.js";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const regras = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
const publicar = readFileSync(new URL("../tools/publicar-versao.mjs", import.meta.url), "utf8");

test("arquivo público de Novidades não vaza função de administrador (D78)", () => {
  for (const n of NOVIDADES)
    for (const item of [...n.melhorias, ...n.correcoes])
      assert.doesNotMatch(item, /ver como usu[aá]rio|administra[cç][aã]o|administrador|simula[cç][aã]o|calend[aá]rio padr[aã]o|conta pendente/i, item);
  // Versão só de administrador: marcada, sem item no arquivo público.
  const soAdmin = NOVIDADES.filter((n) => n.somenteAdmin);
  assert.ok(soAdmin.length >= 5);
  for (const n of soAdmin) assert.equal(n.melhorias.length + n.correcoes.length, 0, n.versao);
  // Perfil comum não vê essas versões na tela.
  const visiveis = agruparNovidadesPorData(NOVIDADES)
    .flatMap((d) => d.versoes.map((v) => v.versao));
  for (const n of soAdmin) assert.ok(!visiveis.includes(n.versao), n.versao);
});

test("servidor entrega Novidades de administrador só a quem administra", () => {
  assert.match(regras, /allow get: if documento == 'novidadesAdmin' && ehAdmin\(\);/);
  assert.match(regras, /allow create, update: if ehAdmin\(\) && documento == 'novidadesAdmin'/);
  assert.match(regras, /allow list: if false;/);
  // Aplicativo só busca com perfil administrador e fora da simulação.
  assert.match(app, /if \(!estado\.ehAdmin \|\| estado\.modoVerComo \|\| !estado\.fb\) return NOVIDADES;/);
  assert.match(app, /doc\(db, "app", "novidadesAdmin"\)/);
  assert.match(app, /mesclarNovidades\(NOVIDADES, itens\)/);
  // Fonte do item de administrador fora do código público.
  assert.match(publicar, /meus-plantoes-projeto\/docs\/novidades-admin\.json/);
  assert.match(publicar, /documents\/app\/novidadesAdmin/);
});

test("mesclar junta item do servidor só na versão certa", () => {
  const comuns = [
    { versao: "1.0.20261228.1200.2", data: "28/12/2026", somenteAdmin: true, melhorias: [], correcoes: [] },
    { versao: "1.0.20261228.1100.1", data: "28/12/2026", melhorias: ["Melhoria comum para todo perfil."], correcoes: [] },
  ];
  const mescladas = mesclarNovidades(comuns, [
    { versao: "1.0.20261228.1200.2", data: "28/12/2026", melhorias: ["Item só de quem administra."], correcoes: [] },
  ]);
  const dias = agruparNovidadesPorData(mescladas);
  assert.deepEqual(dias[0].versoes.map((v) => v.exibida), ["1.0.20261228.2", "1.0.20261228.1"]);
  assert.match(dias[0].versoes[0].melhorias[0], /só de quem administra/);
  // Sem servidor, comum continua sem o item.
  assert.equal(agruparNovidadesPorData(comuns)[0].versoes.length, 1);
});
