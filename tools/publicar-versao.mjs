// Grava a versão publicada no servidor (app/versaoPublicada) para as
// abas abertas receberem o aviso de nova versão na hora, pela escuta.
// Uso, no ato de cada publicação, depois de subir o código:
//   node tools/publicar-versao.mjs
// Lê a versão do app.js (fonte única) e entra com a conta
// administradora dedicada de ~/.config/meus-plantoes/testador.json
// (600, fora do Git). Recusa e-mail sem "teste": credencial oficial
// de pessoa real não entra em rotina (D42). Só escreve o número da
// versão e a data; nenhum dado pessoal.
import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const versao = app.match(/const VERSAO = "([^"]+)"/)[1];
const config = readFileSync(new URL("../firebase-config.js", import.meta.url), "utf8");
const apiKey = config.match(/apiKey:\s*"([^"]+)"/)[1];
const projeto = config.match(/projectId:\s*"([^"]+)"/)[1];
const creds = JSON.parse(readFileSync(homedir() + "/.config/meus-plantoes/testador.json", "utf8"));
const admin = creds.admin;
if (!admin?.email?.toLowerCase().includes("teste"))
  throw new Error("conta administradora dedicada não configurada; recusando credencial oficial");

// Espera a página nova estar no ar antes de gravar o aviso: o
// aviso chegando antes da página fazia Atualizar agora recarregar
// o código velho e o aviso persistir em laço.
const PAGINA = "https://paivarobson.github.io/meus-plantoes/";
let noAr = null;
for (let tentativa = 0; tentativa < 30 && noAr !== versao; tentativa++) {
  try {
    const r = await fetch(PAGINA + "app.js?publicar=" + Date.now(), { cache: "no-store" });
    noAr = r.ok ? (await r.text()).match(/const VERSAO = "([^"]+)"/)?.[1] : null;
  } catch { noAr = null; }
  if (noAr !== versao) await new Promise((r) => setTimeout(r, 10000));
}
if (noAr !== versao)
  throw new Error("página ainda não serve a versão " + versao + " (no ar: " + noAr + "); aviso não gravado, rode de novo quando propagar");

const login = await fetch(
  `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
  { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: admin.email, password: admin.senha, returnSecureToken: true }) });
const sessao = await login.json();
if (!login.ok) throw new Error("login da administradora falhou: " + (sessao.error?.message || login.status));

const url = `https://firestore.googleapis.com/v1/projects/${projeto}/databases/(default)/documents/app/versaoPublicada`;
const cab = { Authorization: "Bearer " + sessao.idToken, "Content-Type": "application/json" };
const gravar = await fetch(url, { method: "PATCH", headers: cab,
  body: JSON.stringify({ fields: {
    versao: { stringValue: versao },
    publicadoEm: { stringValue: new Date().toISOString() },
  } }) });
if (!gravar.ok) throw new Error("gravar versão publicada falhou: HTTP " + gravar.status +
  " (regras novas de firestore.rules já foram publicadas no servidor?)");
const lido = await (await fetch(url, { headers: cab })).json();
const confirmada = lido.fields?.versao?.stringValue;
if (confirmada !== versao) throw new Error("leitura de volta divergiu: " + confirmada);
// Novidades de administrador (D78): fonte no repositório privado,
// fora do código público; grava em app/novidadesAdmin, que a regra
// do servidor só entrega a quem administra.
const fonteAdmin = new URL("../../meus-plantoes-projeto/docs/novidades-admin.json", import.meta.url);
let novidadesAdmin = false;
if (existsSync(fonteAdmin)) {
  const itensJson = readFileSync(fonteAdmin, "utf8");
  JSON.parse(itensJson);
  const urlAdmin = `https://firestore.googleapis.com/v1/projects/${projeto}/databases/(default)/documents/app/novidadesAdmin`;
  const gravarAdmin = await fetch(urlAdmin, { method: "PATCH", headers: cab,
    body: JSON.stringify({ fields: {
      itensJson: { stringValue: itensJson },
      publicadoEm: { stringValue: new Date().toISOString() },
    } }) });
  if (!gravarAdmin.ok) throw new Error("gravar novidades de administrador falhou: HTTP " + gravarAdmin.status +
    " (regras novas de firestore.rules já foram publicadas no servidor?)");
  const lidoAdmin = await (await fetch(urlAdmin, { headers: cab })).json();
  if (lidoAdmin.fields?.itensJson?.stringValue !== itensJson)
    throw new Error("leitura de volta das novidades de administrador divergiu");
  novidadesAdmin = true;
}
console.log(JSON.stringify({ versaoPublicada: confirmada, novidadesAdmin, ok: true }));
