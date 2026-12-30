import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { presencaUsuario } from "../extras.js";
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const regras = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
const AGORA = Date.parse("2026-12-29T22:19:00-03:00");
test("presença online, recente, último acesso e sem registro", () => {
  assert.equal(presencaUsuario("2026-12-29T22:18:00-03:00", AGORA).estado, "online");
  assert.match(presencaUsuario("2026-12-29T22:18:00-03:00", AGORA).texto, /Online agora/);
  const recente = presencaUsuario("2026-12-29T22:10:00-03:00", AGORA);
  assert.equal(recente.estado, "recente");
  assert.match(recente.texto, /Ativo recentemente, há 9 min/);
  const offline = presencaUsuario("2026-12-28T10:00:00-03:00", AGORA);
  assert.equal(offline.estado, "offline");
  assert.match(offline.texto, /Último acesso: 28\/12\/2026 10:00:00 \(Fortaleza\)/);
  assert.match(presencaUsuario("", AGORA).texto, /ainda sem registro/);
});
test("batimento ao abrir, a cada minuto e regras do servidor", () => {
  assert.match(app, /iniciarPresenca\(\);/);
  assert.match(app, /setInterval\(registrarPresenca, 60000\)/);
  assert.match(app, /presencaUsuario\(perfil\)/);
  assert.match(regras, /'ultimoAcessoEm'/);
  assert.match(regras, /hasOnly\(\['nome', 'foto', 'atualizadoEm', 'ultimoAcessoEm'\]\)/);
});
