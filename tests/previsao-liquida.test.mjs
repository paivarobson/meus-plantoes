import { test } from "node:test";
import assert from "node:assert/strict";
import { previsaoLiquida } from "../regras.js";
import { readFileSync } from "node:fs";

test("líquido: sem desconto configurado não inventa percentual", () => {
  const r = previsaoLiquida(100000, {});
  assert.equal(r.liquidoCentavos, null);
  assert.equal(r.configurado, false);
});
test("líquido: percentuais fictícios sobre bruto e saldo", () => {
  const r = previsaoLiquida(100000, { descontosFolha: [
    { nome: "Desconto A", tipo: "percentual", percentual: 10, baseCalculo: "bruto", ativo: true },
    { nome: "Desconto B", tipo: "percentual", percentual: 5, baseCalculo: "apos_primeiro", ativo: true }] });
  assert.equal(r.totalDescontosCentavos, 14500);
  assert.equal(r.liquidoCentavos, 85500);
  assert.match(r.itens[0].base, /10% do bruto/); assert.match(r.itens[1].base, /saldo/);
});
test("líquido: fixo, inativo e inválido", () => {
  const r = previsaoLiquida(100000, { descontosFolha: [
    { nome: "Cota", tipo: "fixo", valorCentavos: 5000, ativo: true },
    { nome: "Off", tipo: "percentual", percentual: 50, ativo: false }] });
  assert.equal(r.liquidoCentavos, 95000);
  const inv = previsaoLiquida(100000, { descontosFolha: [{ nome: "X", tipo: "percentual", percentual: null, ativo: true }] });
  assert.equal(inv.liquidoCentavos, null); assert.ok(inv.erros.length);
});
test("tela mostra líquido, base e configuração", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /Valor líquido previsto/);
  assert.doesNotMatch(app, /Base: bruto previsto menos/);
  assert.match(app, /previsao-descontos/);
  assert.match(app, /Nenhum percentual é aplicado sozinho/);
});

test("preenchimento pendente aplica na própria conta com auditoria de origem", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const regras = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  assert.match(app, /configuracoesPendentes/);
  assert.match(app, /sem sobrescrever/);
  assert.match(app, /origem: String\(pendente\.origem/);
  assert.match(regras, /match \/configuracoesPendentes\/\{uid\}/);
  assert.match(regras, /allow create, update: if ehAdmin\(\)/);
});

test("líquido: nome antigo saldo vale saldo após primeiro, arredonda por item", () => {
  const r = previsaoLiquida(123456, { descontosFolha: [
    { nome: "A", tipo: "percentual", percentual: 10, baseCalculo: "bruto", ativo: true },
    { nome: "B", tipo: "percentual", percentual: 2.5, baseCalculo: "saldo", ativo: true },
    { nome: "C", tipo: "percentual", percentual: 5, baseCalculo: "apos_primeiro", ativo: true }] });
  assert.deepEqual(r.itens.map((i) => i.valorCentavos), [12346, 2778, 5556]);
  assert.equal(r.liquidoCentavos, 102776);
  assert.match(r.itens[1].base, /saldo após o primeiro/);
});
test("líquido: saldo sem desconto anterior não inventa base", () => {
  const r = previsaoLiquida(100000, { descontosFolha: [
    { nome: "B", tipo: "percentual", percentual: 5, baseCalculo: "saldo", ativo: true }] });
  assert.equal(r.liquidoCentavos, null); assert.ok(r.erros.length);
});

test("descontos em Valores, cartão editável sem duplicar Ajustes (D98)", async () => {
  const { secaoDescontosFolha, cartaoDescontoFolha } = await import("../componentes.js");
  const { readFileSync } = await import("node:fs");
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const html = secaoDescontosFolha([{ nome: "Exemplo", tipo: "percentual", percentual: 10, baseCalculo: "bruto", ativo: true }]);
  assert.match(html, /Descontos da folha/); assert.match(html, /10% sobre o bruto/);
  assert.match(html, /id="desc-adicionar"/); assert.match(html, /data-remover-desconto="0"/);
  assert.match(html, /id="desc-nome-0"/); assert.match(html, /id="desc-valor-0"/); assert.match(html, /Usar no líquido/);
  assert.match(cartaoDescontoFolha({ nome: "Fixo", tipo: "fixo", valorCentavos: 1000, ativo: false }, 1), /Inativo/);
  assert.equal((app.match(/secaoDescontosFolha\(a\.descontosFolha\)/g) || []).length, 1);
  assert.doesNotMatch(app, /aj-desc-/); assert.match(app, /Descontos da folha ficam em Valores/);
  assert.ok(css.includes(".desconto-grade{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))"));
  assert.ok(css.includes(".desconto-grade{grid-template-columns:minmax(0,1fr)}"));
});

test("remover desconto pede confirmação e cancelar não apaga", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /if \(!confirm\(`Remover o desconto \$\{nome\}\?`\)\) return;/);
  assert.ok(app.indexOf("Remover o desconto ${nome}") < app.indexOf("descontosFolha: atual.filter((_, i) => i !== indice)"));
});

test("desconto: estado alterado, salvar atualizar, cancelar e tracinho (D104)", async () => {
  const { secaoDescontosFolha } = await import("../componentes.js");
  const html = secaoDescontosFolha([
    { nome: "Exemplo A", tipo: "percentual", percentual: 10, baseCalculo: "bruto", ativo: true },
    { nome: "Exemplo B", tipo: "percentual", percentual: null, ativo: true },
  ]);
  assert.match(html, /data-desconto-estado="0"[^>]*>Salvo</);
  assert.match(html, /id="desc-salvar-0"[^>]*disabled>Atualizar</);
  assert.match(html, /id="desc-salvar-1"[^>]*disabled>Salvar</);
  assert.match(html, /id="desc-cancelar-0"[^>]*disabled>Cancelar</);
  assert.match(html, /data-remover-desconto="0"[^>]*>−</);
  assert.doesNotMatch(html, /data-remover-desconto="0"[^>]*>×</);
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  // Editar marca alterado sem salvar sozinho.
  assert.match(app, /estadoEl\.textContent = "Alterado, não salvo";/);
  assert.doesNotMatch(app, /addEventListener\("change", salvarDescontos\)/);
  assert.match(app, /data-salvar-desconto/);
  assert.match(app, /data-cancelar-desconto/);
  assert.match(app, /Cancelar volta só este cartão ao salvo, sem gravar/);
  assert.match(css, /\.desconto-cartao\.alterado\{/);
  assert.match(css, /\.desconto-acoes\{/);
});


test("IRRF tabela oficial fictício, base bruto menos INSS e redução 2026 (D108)", async () => {
  const { calcularIRRF, previsaoLiquida: pl } = await import("../regras.js");
  assert.equal(calcularIRRF(400000, 80000, { competencia: "2025-06" }).valorCentavos, 8584);
  assert.equal(calcularIRRF(500000, 100000, { competencia: "2026-01" }).valorCentavos, 0);
  const simp = calcularIRRF(300000, 10000, { competencia: "2025-06", descontoSimplificado: true });
  assert.equal(simp.valorCentavos, 0); assert.equal(simp.simplificado, true);
  const r = pl(400000, { descontosFolha: [
    { nome: "Previdência", tipo: "percentual", percentual: 20, baseCalculo: "bruto", ativo: true },
    { nome: "IRRF", tipo: "irrf", dependentes: 0, ativo: true }] }, "2025-06");
  assert.equal(r.itens[1].valorCentavos, 8584);
  assert.match(r.itens[1].base, /tabela oficial/);
  const semInss = pl(400000, { descontosFolha: [{ nome: "IRRF", tipo: "irrf", ativo: true }] }, "2025-06");
  assert.equal(semInss.liquidoCentavos, null); assert.ok(semInss.erros.length);
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(app, /previsao-grade/);
  assert.match(css, /\.previsao-grade\{display:grid/);
  assert.match(css, /@media \(max-width:640px\)\{\.previsao-grade/);
});
