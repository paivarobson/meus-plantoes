import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Teste de isolamento entre contas, em duas camadas:
// 1. Conferência estática do firestore.rules (roda sempre, sem emulador):
//    garante que as proteções continuam escritas no arquivo.
// 2. Teste executável contra o emulador do Firestore (roda quando
//    FIRESTORE_EMULATOR_HOST está definido e o pacote
//    @firebase/rules-unit-testing está instalado). Passo a passo em
//    tests/README.md. Sem emulador, esta parte é pulada e relatada.

const regras = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");

function bloco(match) {
  const inicio = regras.indexOf(match);
  assert.ok(inicio >= 0, `bloco ${match} não encontrado`);
  const resto = regras.slice(inicio);
  const fim = resto.indexOf("\n    match ", 10);
  return fim === -1 ? resto : resto.slice(0, fim);
}

test("regras: estrutura de coleções e fechamento padrão", () => {
  for (const colecao of ["admins/{uid}", "profiles/{uid}", "invites/{emailConvidado}",
    "inviteCodes/{codigo}", "waitlist/{emailPedido}", "users/{uid}"]) {
    assert.ok(regras.includes(`match /${colecao}`), colecao);
  }
  assert.ok(regras.includes("match /{document=**}"));
  assert.ok(bloco("match /{document=**}").includes("allow read, write: if false"));
});

test("regras: plantões do dono; administrador só lê, nunca escreve", () => {
  const users = bloco("match /users/{uid}");
  assert.ok(users.includes("dono(uid) && emailConfirmado() && perfilAprovado(uid)"));
  // Fase 1 do D38: leitura do administrador geral, um usuário por vez.
  assert.ok(users.includes("|| ehAdmin()"));
  assert.ok(users.includes("allow list: if false"));
  // Escrita e remoção continuam só do dono: ehAdmin não aparece nelas.
  const escrita = users.slice(users.indexOf("allow create, update"));
  assert.ok(!escrita.includes("ehAdmin"), "admin não escreve nem apaga plantão");
});

test("regras: perfil nasce pendente e ninguém se promove", () => {
  const profiles = bloco("match /profiles/{uid}");
  assert.ok(profiles.includes("request.resource.data.role == 'usuaria'"));
  assert.ok(profiles.includes("request.resource.data.status == 'pending'"));
  // Resgate de convite só de pending para approved.
  assert.ok(profiles.includes("resource.data.status == 'pending'"));
  assert.ok(profiles.includes("temConvite()"));
  // Resgate com código: código gravado no cadastro e válido p/ o e-mail.
  assert.ok(profiles.includes("codigoValido(request.resource.data.conviteCodigo)"));
});

test("regras: admin administra cadastro, convite e espera; admins só no console", () => {
  assert.ok(bloco("match /profiles/{uid}").includes("allow list: if ehAdmin()"));
  assert.ok(bloco("match /invites/{emailConvidado}").includes("allow delete: if ehAdmin()"));
  assert.ok(bloco("match /waitlist/{emailPedido}").includes("allow list: if ehAdmin()"));
  assert.ok(bloco("match /admins/{uid}").includes("allow create, update, delete: if false"));
});

test("regras: código de convite só do admin, só p/ o e-mail certo, uso único", () => {
  const codigos = bloco("match /inviteCodes/{codigo}");
  assert.ok(codigos.includes("allow list: if ehAdmin()"));
  assert.ok(codigos.includes("resource.data.email == email().lower()"));
  assert.ok(codigos.includes("request.resource.data.status == 'usado'"));
  assert.ok(codigos.includes("allow delete: if ehAdmin()"));
  assert.ok(regras.includes("function codigoValido(codigo)"));
});

test("regras: lista de espera só cria o próprio pedido", () => {
  const waitlist = bloco("match /waitlist/{emailPedido}");
  assert.ok(waitlist.includes("email().lower() == emailPedido"));
  assert.ok(waitlist.includes("request.resource.data.status == 'aguardando'"));
});

// ---------- camada executável (emulador) ----------

let rulesTesting = null;
try {
  rulesTesting = await import("@firebase/rules-unit-testing");
} catch {
  rulesTesting = null;
}
const emulador = process.env.FIRESTORE_EMULATOR_HOST;
const podeRodar = Boolean(rulesTesting && emulador);

test("isolamento no emulador: contas, convite, admin e desativada",
  { skip: podeRodar ? false : "sem emulador/pacote: ver tests/README.md" },
  async () => {
    const { initializeTestEnvironment, assertSucceeds, assertFails } = rulesTesting;
    const [host, porta] = emulador.split(":");
    const ambiente = await initializeTestEnvironment({
      projectId: "meus-plantoes-teste",
      firestore: { rules: regras, host, port: Number(porta) },
    });
    try {
      const docDados = {
        schemaVersion: 1, primeiroUsoFeito: true, originais: [],
        movimentacoes: [], ajustes: {}, atualizadoEm: "2027-01-01T00:00:00Z",
      };
      // Semeadura sem regras: admin, aprovada, pendente, desativada, convidada.
      await ambiente.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();
        const { doc, setDoc } = await import("firebase/firestore");
        await setDoc(doc(db, "admins/admin1"), { criadoEm: "x" });
        await setDoc(doc(db, "profiles/admin1"),
          { email: "admin@exemplo.com", nome: "Admin", role: "admin", status: "approved" });
        await setDoc(doc(db, "profiles/aprovada1"),
          { email: "aprovada@exemplo.com", nome: "A", role: "usuaria", status: "approved" });
        await setDoc(doc(db, "profiles/pendente1"),
          { email: "pendente@exemplo.com", nome: "P", role: "usuaria", status: "pending" });
        await setDoc(doc(db, "profiles/desativada1"),
          { email: "desativada@exemplo.com", nome: "D", role: "usuaria", status: "disabled" });
        await setDoc(doc(db, "profiles/convidada1"),
          { email: "convidada@exemplo.com", nome: "C", role: "usuaria", status: "pending" });
        await setDoc(doc(db, "invites/convidada@exemplo.com"),
          { email: "convidada@exemplo.com", criadoEm: "x", criadoPor: "admin@exemplo.com" });
        await setDoc(doc(db, "profiles/comcodigo1"),
          { email: "comcodigo@exemplo.com", nome: "CC", role: "usuaria", status: "pending" });
        await setDoc(doc(db, "inviteCodes/ABCD2345EF"),
          { email: "comcodigo@exemplo.com", codigo: "ABCD2345EF", criadoEm: "x",
            criadoPor: "admin@exemplo.com", status: "ativo" });
        await setDoc(doc(db, "users/aprovada1"), docDados);
        await setDoc(doc(db, "users/desativada1"), docDados);
        await setDoc(doc(db, "waitlist/pendente@exemplo.com"),
          { email: "pendente@exemplo.com", nome: "P", criadoEm: "x", status: "aguardando" });
      });

      const { doc, getDoc, setDoc, updateDoc, collection, getDocs } =
        await import("firebase/firestore");
      const como = (uid, email) =>
        ambiente.authenticatedContext(uid, { email, email_verified: true }).firestore();
      const admin = como("admin1", "admin@exemplo.com");
      const aprovada = como("aprovada1", "aprovada@exemplo.com");
      const pendente = como("pendente1", "pendente@exemplo.com");
      const desativada = como("desativada1", "desativada@exemplo.com");
      const convidada = como("convidada1", "convidada@exemplo.com");
      const comCodigo = como("comcodigo1", "comcodigo@exemplo.com");
      const anonimo = ambiente.unauthenticatedContext().firestore();

      // Aprovada lê e grava os próprios plantões; outra conta, não.
      await assertSucceeds(getDoc(doc(aprovada, "users/aprovada1")));
      await assertSucceeds(setDoc(doc(aprovada, "users/aprovada1"), docDados));
      await assertFails(getDoc(doc(pendente, "users/aprovada1")));
      await assertFails(setDoc(doc(pendente, "users/aprovada1"), docDados));

      // Administrador lê a agenda de cada usuário (fase 1 do D38),
      // mas nunca grava nem lista em massa.
      await assertSucceeds(getDoc(doc(admin, "users/aprovada1")));
      await assertFails(setDoc(doc(admin, "users/aprovada1"), docDados));
      await assertFails(getDocs(collection(admin, "users")));

      // Pendente e desativada não acessam nem os próprios dados.
      await assertFails(getDoc(doc(pendente, "users/pendente1")));
      await assertFails(setDoc(doc(pendente, "users/pendente1"), docDados));
      await assertFails(getDoc(doc(desativada, "users/desativada1")));
      await assertFails(setDoc(doc(desativada, "users/desativada1"), docDados));

      // Ninguém se aprova sem convite; com convite, resgata e entra.
      await assertFails(updateDoc(doc(pendente, "profiles/pendente1"), { status: "approved" }));
      await assertSucceeds(updateDoc(doc(convidada, "profiles/convidada1"), { status: "approved" }));
      await assertSucceeds(setDoc(doc(convidada, "users/convidada1"), docDados));

      // Código de convite: sem código ou com código errado, não aprova;
      // código de outra pessoa nem é legível; com o código certo,
      // aprova e o código fica usado (não resgata de novo).
      await assertFails(updateDoc(doc(comCodigo, "profiles/comcodigo1"),
        { status: "approved", conviteCodigo: "ERRADO1234" }));
      await assertFails(getDoc(doc(pendente, "inviteCodes/ABCD2345EF")));
      await assertSucceeds(getDoc(doc(comCodigo, "inviteCodes/ABCD2345EF")));
      const { writeBatch } = await import("firebase/firestore");
      const lote = writeBatch(comCodigo);
      lote.update(doc(comCodigo, "profiles/comcodigo1"),
        { status: "approved", conviteCodigo: "ABCD2345EF", atualizadoEm: "x" });
      lote.update(doc(comCodigo, "inviteCodes/ABCD2345EF"),
        { status: "usado", usadoPor: "comcodigo1", usadoEm: "x" });
      await assertSucceeds(lote.commit());
      await assertFails(updateDoc(doc(comCodigo, "inviteCodes/ABCD2345EF"),
        { status: "ativo" }));

      // Perfil novo não nasce aprovado nem admin.
      const nova = como("nova1", "nova@exemplo.com");
      await assertFails(setDoc(doc(nova, "profiles/nova1"),
        { email: "nova@exemplo.com", nome: "N", role: "admin", status: "approved" }));
      await assertSucceeds(setDoc(doc(nova, "profiles/nova1"),
        { email: "nova@exemplo.com", nome: "N", role: "usuaria", status: "pending" }));

      // Lista de espera: só o próprio pedido.
      await assertSucceeds(setDoc(doc(nova, "waitlist/nova@exemplo.com"),
        { email: "nova@exemplo.com", nome: "N", criadoEm: "x", status: "aguardando" }));
      await assertFails(setDoc(doc(nova, "waitlist/outra@exemplo.com"),
        { email: "outra@exemplo.com", nome: "O", criadoEm: "x", status: "aguardando" }));
      await assertFails(getDocs(collection(pendente, "waitlist")));

      // Admin administra: lista espera e perfis, aprova, convida, desativa.
      await assertSucceeds(getDocs(collection(admin, "waitlist")));
      await assertSucceeds(getDocs(collection(admin, "profiles")));
      await assertSucceeds(updateDoc(doc(admin, "waitlist/pendente@exemplo.com"), { status: "aprovado" }));
      await assertSucceeds(updateDoc(doc(admin, "profiles/pendente1"), { status: "approved" }));
      await assertSucceeds(setDoc(doc(admin, "invites/nova@exemplo.com"),
        { email: "nova@exemplo.com", criadoEm: "x", criadoPor: "admin@exemplo.com" }));
      await assertSucceeds(updateDoc(doc(admin, "profiles/aprovada1"), { status: "disabled" }));
      // E a desativada pelo admin perde o acesso na hora.
      await assertFails(getDoc(doc(aprovada, "users/aprovada1")));

      // Nem o admin cria administrador pelo aplicativo.
      await assertFails(setDoc(doc(admin, "admins/nova1"), { criadoEm: "x" }));

      // Sem login, nada.
      await assertFails(getDoc(doc(anonimo, "users/aprovada1")));
      await assertFails(getDoc(doc(anonimo, "profiles/aprovada1")));
    } finally {
      await ambiente.cleanup();
    }
  });
