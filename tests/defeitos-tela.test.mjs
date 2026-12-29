import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8") + readFileSync(new URL("../componentes.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

test("data completa no seletor do aparelho, hora pt-BR controlada (D81)", () => {
  assert.match(app, /type="date"/);
  assert.doesNotMatch(app, /type="time"/);
  assert.doesNotMatch(app, /placeholder="dd\/mm\/aaaa"/);
  assert.match(app, /placeholder="hh:mm"/);
  assert.match(app, /lerDataBr/);
  assert.match(app, /lerHoraBr/);
});

test("valores mostra total mesmo zerado", () => {
  assert.match(app, /class="previsao-total">\$\{prev\.totalCentavos === null \? "incompleto" : formatarReais\(prev\.totalCentavos\)\}/);
});

test("previsão da folha: bruto em destaque, período claro, detalhe recolhível", () => {
  assert.match(app, /Valor bruto previsto/);
  assert.match(app, /previsao-periodo-texto">\$\{fmtDataCurta\(prev\.janela\.inicio\)\} a \$\{fmtDataCurta\(prev\.janela\.fim\)\}/);
  assert.doesNotMatch(app, /Folha de \$\{fmtDataCurta/);
  assert.match(app, /<details class="previsao-detalhe"><summary>Detalhe por categoria<\/summary>/);
  assert.match(css, /\.previsao-total\{font-size:34px/);
  assert.match(css, /\.previsao-detalhe summary\{[^}]*min-height:44px/);
});

test("Conta e Ajustes têm título", () => {
  assert.match(app, /<h2>Conta<\/h2>/);
  assert.match(app, /<h2>Ajustes<\/h2>/);
});

test("mostrar senha junto do campo", () => {
  assert.match(app, /class="campo-senha"/);
  assert.match(css, /\.campo-senha\{display:flex/);
});

test("aviso de nova versão só na tela principal", () => {
  assert.match(app, /function mostrarAvisoAtualizacao\(\) \{\n  if \(estado\.tela !== "principal"\) return;/);
});

test("outro dia da troca: seletor do aparelho, sem número sem barra (D81)", async () => {
  const comp = await import("../componentes.js");
  assert.match(comp.campoData("acao-troca-outro"), /type="date"/);
  assert.match(comp.campoData("acao-troca-outro"), /calendário do aparelho/);
  assert.equal(comp.lerDataBr("2026-12-28"), "2026-12-28");
  assert.equal(comp.lerDataBr("28/12/2026"), "2026-12-28");
  assert.equal(comp.lerDataBr("28122026"), "2026-12-28");
  assert.equal(comp.lerDataBr("2026-02-31"), "");
  assert.equal(comp.lerDataBr(""), "");
  assert.match(comp.campoDiaMes("aj-novo-feriado-data"), /data-mascara="dia-mes"/);
  assert.equal(comp.mascararDiaMes("1508"), "15/08");
  assert.match(app, /e\.target\.value = mascararDiaMes\(e\.target\.value\)/);
  assert.doesNotMatch(app, /function mascararData|Exemplo: 09012027/);
  assert.match(comp.campoHora("aj-inicio-diurno", "07:00"), /value="07:00"/);
});

test("nova versão: atualizar agora, depois, campo não salvo, sem recarregar sozinho (D44)", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /id="atualizar-agora"[\s\S]*?>Atualizar agora</);
  assert.match(html, /id="atualizar-depois"[^>]*>Depois</);
  assert.match(app, /campoMexido/);
  assert.match(app, /pode não ter sido salvo/);
  assert.doesNotMatch(app, /controllerchange[\s\S]{0,120}location\.reload/);
  assert.equal((app.match(/location\.replace\(location\.pathname \+ "\?atualizar="/g) || []).length, 1);
});

test("aviso de nova versão pela publicação no servidor, sem checagem periódica (D50)", () => {
  assert.match(app, /function escutarVersaoPublicada/);
  assert.match(app, /doc\(db, "app", "versaoPublicada"\)/);
  assert.match(app, /versaoMaisNova\(publicada, VERSAO\)/);
  assert.doesNotMatch(app, /checarNovaVersao/);
  assert.doesNotMatch(app, /setInterval\([^)]*Versao/);
  assert.match(app, /escutarVersaoPublicada\(\);/);
  
  assert.match(app, /versaoDispensada = versaoNovaDetectada/);
  const fn = app.match(/function versaoMaisNova[\s\S]*?\n}/)[0];
  const versaoMaisNova = new Function(fn + "; return versaoMaisNova;")();
  assert.equal(versaoMaisNova("1.13.20261228.1115", "1.13.20261228.1101"), true);
  assert.equal(versaoMaisNova("1.13.20261228.1101", "1.13.20261228.1101"), false);
  assert.equal(versaoMaisNova("1.9.20261228.9999", "1.13.20261228.1101"), false);
});

test("interface chama valor da hora, nunca taxa", () => {
  const regras = readFileSync(new URL("../regras.js", import.meta.url), "utf8");
  const backup = readFileSync(new URL("../backup.js", import.meta.url), "utf8");
  for (const fonte of [app, regras, backup]) {
    assert.doesNotMatch(fonte, /sem taxa|Falta taxa|Taxa bruta|Taxas de valor|taxa inválida|Taxa inválida/);
  }
  assert.doesNotMatch(app, /Valor bruto da hora/);
  assert.match(app, /Falta valor da hora nos Ajustes/);
  assert.match(app, /sem valor da hora/);
});
