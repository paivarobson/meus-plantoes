import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Fase 1 do desenho D38: administrador geral abre a agenda de cada
// usuário em simulação fiel completa, inclusive Valores reais só neste modo, sem persistência.
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

test("admin: botão Ver agenda abre simulação fiel sem persistir", () => {
  assert.ok(app.includes("data-ver-agenda"));
  assert.ok(app.includes("renderAgendaUsuario"));
  assert.ok(app.includes("simulação fiel"));
  // A tela da agenda do usuário não grava nada: sem salvar nem escrita
  // no documento da pessoa dentro de renderAgendaUsuario.
  const inicio = app.indexOf("function renderAgendaUsuario");
  const fim = app.indexOf("// ---------- backup", inicio);
  const trecho = app.slice(inicio, fim);
  assert.ok(!trecho.includes("salvar()"));
  assert.ok(!trecho.includes("setDoc"));
  assert.ok(!trecho.includes("updateDoc"));
  assert.ok(!trecho.includes("deleteDoc"));
});

test("admin: cópia completa com valores, só administrador abre", () => {
  assert.ok(app.includes("ajustesCompletos"));
  assert.ok(!app.includes("delete ajustesLimpos"));
  assert.ok(app.includes("if (!estado.ehAdmin) return;"));
});

test("admin: abrir agenda volta ao topo, calendário primeiro", () => {
  const trecho = app.slice(app.indexOf('estado.aba = "calendario";\n  estado.lancandoEscala = false;'));
  assert.ok(trecho.slice(0, 400).includes("window.scrollTo(0, 0)"));
});
