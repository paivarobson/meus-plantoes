import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Administração: aprovar e recusar claros na lista de espera e na
// conta pendente, sempre com confirmação. Recusar conta pendente
// desativa sem apagar nada e pode reativar depois.
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

test("admin: lista de espera com Aprovar e Recusar com confirmação", () => {
  assert.ok(app.includes("data-aprovar-espera"));
  assert.ok(app.includes("data-recusar-espera"));
  assert.ok(app.includes("Aprovar a entrada de"));
  assert.ok(app.includes("Recusar o pedido de"));
});

test("admin: conta pendente com Aprovar e Recusar com confirmação", () => {
  assert.ok(app.includes("data-aprovar-perfil"));
  assert.ok(app.includes("data-recusar-perfil"));
  assert.ok(app.includes("Aprovar a conta de"));
  assert.ok(app.includes("Recusar a conta de"));
  assert.ok(app.includes('mudarStatus("[data-recusar-perfil]", "disabled"'));
});
