import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (a) => readFileSync(new URL(`../${a}`, import.meta.url), "utf8");

test("inventário único: todo controle tem caso, sem cobertura fingida", () => {
  const inv = JSON.parse(ler("tools/inventario-telas.json"));
  const idsApp = new Set([...(ler("app.js") + ler("index.html")).matchAll(/id="([a-z][a-z0-9-]*)"/g)].map((m) => m[1]));
  const naoControles = new Set(["conteudo-aba", "estado-sync", "folha-titulo", "feedback-contador", "feedback-erro", "feedback-previa-img", "feedback-previa-info", "demo-resultado", "acao-alertas", "aviso-atualizacao", "descontos-lista", "descontos-titulo", "popup-cabecalho"]);
  const noInventario = new Map();
  for (const tela of inv.telas) for (const c of tela.controles) {
    assert.ok(c.caso?.length > 10, `${c.id} sem caso`);
    assert.ok(["automatica-estatica", "nao-coberta-automaticamente", "automatica-estatica+clique-nao-coberto"].includes(c.cobertura), c.id);
    if (c.cobertura.includes("nao-coberto") || c.cobertura === "nao-coberta-automaticamente") assert.ok(c.motivo, `${c.id} sem motivo`);
    noInventario.set(c.id, tela.tela);
  }
  for (const id of idsApp) if (!naoControles.has(id))
    assert.ok(noInventario.has(id), `controle fora do inventário: ${id}`);
  assert.equal(noInventario.get("mes-titulo"), "calendario-e-seletor-mes-ano");
});
