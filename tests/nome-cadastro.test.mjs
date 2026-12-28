import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (a) => readFileSync(new URL(`../${a}`, import.meta.url), "utf8");

test("nome obrigatório no cadastro novo, convite e lista de espera", () => {
  const app = ler("app.js") + ler("componentes.js");
  // Campo Nome em todo cadastro novo, não só na lista de espera.
  assert.match(app, /camposNomeSobrenome\(\{ prefixo: "campo"/);
  assert.match(app, /id="\$\{prefixo\}-sobrenome"[^>]*required/);
  assert.match(app, /id="\$\{prefixo\}-nome"[^>]*required/);
  // Google e e-mail/senha bloqueiam criar conta sem nome.
  assert.equal((app.match(/if \(criar && !nomeCompleto/g) || []).length, 2);
  assert.match(app, /Escreva nome e sobrenome para criar a conta\./);
  // Nome digitado e confirmado fica guardado até o perfil nascer.
  assert.match(app, /guardarNomeCadastro\(nomeCompletoCadastro, email\)/);
  assert.match(app, /nome: nomeCadastroGuardado\(email\)/);
});

test("nome do Google nunca é gravado sem confirmação", () => {
  const app = ler("app.js") + ler("componentes.js");
  assert.doesNotMatch(app, /nome: usuario\.displayName/);
  assert.doesNotMatch(app, /estado\.usuario\.displayName/);
  // Guardado para outro e-mail não se aplica; conta antiga aprovada
  // não recebe nome guardado sem confirmar na tela.
  assert.match(app, /g\.email !== String\(email\)\.toLowerCase\(\)/);
  assert.match(app, /estado\.perfilNovo \|\| estado\.perfil\.status === "pending"/);
});

test("cadastro novo sem nome completa; antigo sem nome não trava", () => {
  const app = ler("app.js") + ler("componentes.js");
  // Novo: tela Complete seu nome antes de seguir, campo vazio.
  assert.match(app, /estado\.perfilNovo && !nomeCompletoValido\(estado\.perfil\.nome\)/);
  assert.match(app, /function telaCompletarNome\(\)/);
  assert.match(app, /Salvar nome e continuar/);
  // Sem convite: código e lista de espera exigem nome confirmado.
  assert.match(app, /const exigirNome = async/);
  assert.equal((app.match(/if \(!await exigirNome\(\)\) return;/g) || []).length, 2);
  // Antigo aprovado: convite dispensável na principal, Agora não
  // dispensa na sessão e o uso continua.
  assert.match(app, /camposNomeSobrenome\(\{ prefixo: "campo-completar"/);
  assert.match(app, /btn-completar-nome-depois/);
  assert.match(app, /sessionStorage\.setItem\("mp-nome-depois"/);
  assert.match(app, /Pode deixar para depois, o aplicativo continua funcionando\./);
  // Só grava o escrito e confirmado, perfil e ajustes juntos.
  assert.match(app, /async function salvarNomeConfirmado\(nome\)/);
});
