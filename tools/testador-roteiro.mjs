// Testador de roteiro do Meus Plantões público (D41).
// Sem tela e sem agente clicando: entra com a conta específica de teste,
// grava o mesmo documento que a tela grava (users/{uid}) usando as
// mesmas regras puras de regras.js, confere o resultado esperado de
// cada passo, prova o isolamento e apaga os dados de teste ao fim.
//
// Uso: node tools/testador-roteiro.mjs [--simular]
// Ambiente de testes dedicado (D42): conta usuária de teste e conta
// administradora de teste, e-mails próprios de teste, dados fictícios.
// Credencial oficial de pessoa real NUNCA entra em teste: o roteiro
// recusa e-mail sem "teste" no endereço.
// Credencial fora do Git e fora do chat: arquivo
// ~/.config/meus-plantoes/testador.json (permissão 600) com
// {"usuaria": {"email": "...", "senha": "..."},
//  "admin": {"email": "...", "senha": "..."}}
// ou variáveis MEUS_PLANTOES_TESTE_EMAIL/SENHA (usuária) e
// MEUS_PLANTOES_TESTE_ADMIN_EMAIL/SENHA (administradora).
// Nunca versionar esse arquivo.
// --simular roda o roteiro em memória, sem rede, para validar a lógica.
import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { agendaEfetiva, movimentacoesQueContam, AJUSTES_PADRAO } from "../regras.js";

const simular = process.argv.includes("--simular");
const defeitos = [];
const passos = [];
function conferir(nome, condicao, detalhe = "") {
  passos.push(nome + (condicao ? ": ok" : ": FALHOU " + detalhe));
  if (!condicao) defeitos.push(nome + " " + detalhe);
}

// Cenário fictício em 2099: nunca colide com agenda real.
function documentoBase() {
  return {
    schemaVersion: 1,
    primeiroUsoFeito: true,
    originais: [
      { id: "teste-1", data: "2099-01-04", turno: "diurno" },
      { id: "teste-2", data: "2099-01-07", turno: "diurno" },
      { id: "teste-3", data: "2099-01-10", turno: "diurno" },
    ],
    movimentacoes: [],
    ajustes: { ...AJUSTES_PADRAO, nome: "Conta de teste", versaoGravacao: "teste" },
    auditoria: [],
    atualizadoEm: new Date().toISOString(),
  };
}

function conferirCenario(doc, esperado, rotulo) {
  const agenda = agendaEfetiva(doc.originais, doc.movimentacoes);
  const trabalho = [...agenda.values()].filter((d) => d.tipo !== "cedido").length;
  conferir(rotulo + " plantões efetivos", trabalho === esperado.efetivos,
    `esperado ${esperado.efetivos}, veio ${trabalho}`);
  const limite = movimentacoesQueContam(doc.movimentacoes, "2099-01");
  conferir(rotulo + " limite do mês", limite === esperado.limite,
    `esperado ${esperado.limite}, veio ${limite}`);
  return agenda;
}

// Roteiro: cada passo devolve o documento alterado, como a tela faz.
const ROTEIRO = [
  ["criar escala original", (doc) => doc, { efetivos: 3, limite: 0 }],
  ["editar turno para noturno", (doc) => {
    doc.originais[0].turno = "noturno"; return doc;
  }, { efetivos: 3, limite: 0 }],
  ["pegar extra de vaga aberta", (doc) => {
    doc.movimentacoes.push({ id: "teste-extra", tipo: "extra", origem: "vaga_aberta",
      colega: "", nota: "", desfeita: false,
      dias: [{ data: "2099-01-05", papel: "extra", turno: "diurno" }] });
    return doc;
  }, { efetivos: 4, limite: 0 }],
  ["trocar dia com colega", (doc) => {
    doc.movimentacoes.push({ id: "teste-troca", tipo: "troca", origem: null,
      colega: "Colega fictício", nota: "", desfeita: false,
      dias: [{ data: "2099-01-07", papel: "cedido", turno: "diurno" },
             { data: "2099-01-08", papel: "recebido", turno: "diurno" }] });
    return doc;
  }, { efetivos: 4, limite: 1 }],
  ["ceder dia", (doc) => {
    doc.movimentacoes.push({ id: "teste-cessao", tipo: "cessao", origem: null,
      colega: "Colega fictício", nota: "", desfeita: false,
      dias: [{ data: "2099-01-10", papel: "cedido", turno: "diurno" }] });
    return doc;
  }, { efetivos: 3, limite: 2 }],
  ["desfazer cessão", (doc) => {
    doc.movimentacoes.find((m) => m.id === "teste-cessao").desfeita = true;
    return doc;
  }, { efetivos: 4, limite: 1 }],
  ["remover extra", (doc) => {
    doc.movimentacoes = doc.movimentacoes.filter((m) => m.id !== "teste-extra");
    return doc;
  }, { efetivos: 3, limite: 1 }],
];

// Conversão JS -> formato de campos da API REST do Firestore.
function campo(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(campo) } };
  return { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, campo(x)])) } };
}
function descampo(f) {
  if (!f) return null;
  if ("nullValue" in f) return null;
  if ("booleanValue" in f) return f.booleanValue;
  if ("integerValue" in f) return Number(f.integerValue);
  if ("doubleValue" in f) return f.doubleValue;
  if ("stringValue" in f) return f.stringValue;
  if ("arrayValue" in f) return (f.arrayValue.values || []).map(descampo);
  if ("mapValue" in f) return Object.fromEntries(
    Object.entries(f.mapValue.fields || {}).map(([k, x]) => [k, descampo(x)]));
  return null;
}

function credenciais() {
  const env = process.env;
  if (env.MEUS_PLANTOES_TESTE_EMAIL && env.MEUS_PLANTOES_TESTE_SENHA)
    return {
      usuaria: { email: env.MEUS_PLANTOES_TESTE_EMAIL, senha: env.MEUS_PLANTOES_TESTE_SENHA },
      admin: env.MEUS_PLANTOES_TESTE_ADMIN_EMAIL && env.MEUS_PLANTOES_TESTE_ADMIN_SENHA
        ? { email: env.MEUS_PLANTOES_TESTE_ADMIN_EMAIL, senha: env.MEUS_PLANTOES_TESTE_ADMIN_SENHA }
        : null,
    };
  const caminho = homedir() + "/.config/meus-plantoes/testador.json";
  if (existsSync(caminho)) {
    const bruto = JSON.parse(readFileSync(caminho, "utf8"));
    // Formato antigo de conta única continua aceito como usuária.
    if (bruto.email && bruto.senha) return { usuaria: bruto, admin: null };
    return { usuaria: bruto.usuaria || null, admin: bruto.admin || null };
  }
  return null;
}

// Trava D42: teste só com e-mail dedicado de teste.
function exigirEmailDeTeste(cred, papel) {
  if (!cred?.email || !cred.email.toLowerCase().includes("teste"))
    throw new Error(papel + ": e-mail não é dedicado de teste; recusando usar credencial oficial em teste");
}

async function entrar(apiKey, cred, papel) {
  exigirEmailDeTeste(cred, papel);
  const login = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
    { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: cred.email, password: cred.senha, returnSecureToken: true }) });
  const sessao = await login.json();
  if (!login.ok) throw new Error("login da conta de teste (" + papel + ") falhou: " + (sessao.error?.message || login.status));
  return sessao;
}

async function principal() {
  if (simular) {
    let doc = documentoBase();
    for (const [nome, passo, esperado] of ROTEIRO) {
      doc = passo(structuredClone(doc));
      conferirCenario(doc, esperado, nome);
    }
    console.log(JSON.stringify({ modo: "simulado", passos, defeitos }, null, 2));
    process.exit(defeitos.length ? 1 : 0);
  }

  const creds = credenciais();
  if (!creds?.usuaria) {
    console.log(JSON.stringify({ defeitos: ["ambiente de testes não configurado: ~/.config/meus-plantoes/testador.json (600) com usuaria e admin de teste"] }, null, 2));
    process.exit(2);
  }
  if (!creds.admin) defeitos.push("conta administradora de teste não configurada (D42)");
  const config = readFileSync(new URL("../firebase-config.js", import.meta.url), "utf8");
  const apiKey = config.match(/apiKey:\s*"([^"]+)"/)[1];
  const projeto = config.match(/projectId:\s*"([^"]+)"/)[1];

  const sessao = await entrar(apiKey, creds.usuaria, "usuária");
  const uid = sessao.localId;
  const base = `https://firestore.googleapis.com/v1/projects/${projeto}/databases/(default)/documents`;
  const cab = { Authorization: "Bearer " + sessao.idToken, "Content-Type": "application/json" };
  const meuDoc = `${base}/users/${uid}`;

  // Proteção: se já houver documento que não é de teste, não toca.
  const antes = await fetch(meuDoc, { headers: cab });
  if (antes.ok) {
    const atual = descampo({ mapValue: { fields: (await antes.json()).fields } });
    if (atual?.ajustes?.nome !== "Conta de teste")
      throw new Error("documento existente não é de teste; abortando sem tocar");
  }

  try {
    let doc = documentoBase();
    for (const [nome, passo, esperado] of ROTEIRO) {
      doc = passo(structuredClone(doc));
      doc.atualizadoEm = new Date().toISOString();
      const gravar = await fetch(meuDoc, { method: "PATCH", headers: cab,
        body: JSON.stringify({ fields: Object.fromEntries(
          Object.entries(doc).map(([k, v]) => [k, campo(v)])) }) });
      conferir(nome + " gravou", gravar.ok, "HTTP " + gravar.status);
      const lido = await fetch(meuDoc, { headers: cab });
      const relido = descampo({ mapValue: { fields: (await lido.json()).fields } });
      conferirCenario(relido, esperado, nome);
    }
    // Isolamento: outro usuário e listagem precisam ser negados.
    const outro = await fetch(`${base}/users/uid-inexistente-teste`, { headers: cab });
    conferir("isolamento: ler outro usuário negado", outro.status === 403, "HTTP " + outro.status);
    const lista = await fetch(`${base}/users`, { headers: cab });
    conferir("isolamento: listar usuários negado", lista.status === 403, "HTTP " + lista.status);
    // Administradora de teste (D42): lê a agenda da usuária de teste,
    // nunca escreve nela, e lista perfis. Sem credencial oficial.
    if (creds.admin) {
      const sessaoAdmin = await entrar(apiKey, creds.admin, "administradora");
      const cabAdmin = { Authorization: "Bearer " + sessaoAdmin.idToken, "Content-Type": "application/json" };
      const leitura = await fetch(meuDoc, { headers: cabAdmin });
      conferir("admin de teste lê agenda da usuária de teste", leitura.ok, "HTTP " + leitura.status);
      const escrita = await fetch(meuDoc, { method: "PATCH", headers: cabAdmin,
        body: JSON.stringify({ fields: {} }) });
      conferir("admin de teste não escreve na agenda alheia", escrita.status === 403, "HTTP " + escrita.status);
      const perfis = await fetch(`${base}/profiles`, { headers: cabAdmin });
      conferir("admin de teste lista perfis", perfis.ok, "HTTP " + perfis.status);
    }
  } finally {
    // Limpeza sempre: apaga os dados de teste e confere.
    const apagar = await fetch(meuDoc, { method: "DELETE", headers: cab });
    conferir("limpeza apagou", apagar.ok, "HTTP " + apagar.status);
    const depois = await fetch(meuDoc, { headers: cab });
    conferir("limpeza conferida (404)", depois.status === 404, "HTTP " + depois.status);
  }
  console.log(JSON.stringify({ modo: "conta-de-teste", passos, defeitos }, null, 2));
  process.exit(defeitos.length ? 1 : 0);
}

principal().catch((e) => {
  console.log(JSON.stringify({ defeitos: [String(e.message || e)], passos }, null, 2));
  process.exit(1);
});
