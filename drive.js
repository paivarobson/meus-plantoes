// Backup no Google Drive da própria pessoa, via Google Identity
// Services, escopo drive.file: o aplicativo só enxerga os arquivos que
// ele mesmo criou no Drive dela, nada além disso. Os escopos openid,
// email e profile servem só para mostrar qual conta Google autorizou,
// que pode ser diferente da conta do aplicativo.
//
// Fluxo: conectar (a pessoa autoriza na conta Google dela) e enviar o
// backup (cria o arquivo numa pasta "Meus Plantões" criada pelo app).
// O token fica só na memória da aba; nada é guardado no servidor.
// Token vencido no meio do envio: reconecta e repete uma vez.

import { DRIVE_CLIENT_ID, driveConfigurado } from "./firebase-config.js";

const ESCOPO = "openid email profile https://www.googleapis.com/auth/drive.file";
const PASTA = "Meus Plantões";

let tokenClient = null;
let accessToken = null;
let tokenExpiraEm = 0;
let conta = null; // { email, nome } da conta Google autorizada

function carregarGis() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Não foi possível carregar o login do Google."));
    document.head.appendChild(script);
  });
}

export function driveProntoParaConfigurar() {
  return driveConfigurado();
}

export function driveConectado() {
  return !!accessToken && Date.now() < tokenExpiraEm;
}

// Conta Google autorizada no Drive, para a tela mostrar e a pessoa
// conferir se é a conta certa. Null quando não conectado ou quando o
// Google não informou; a conexão do Drive vale mesmo sem o nome.
export function contaDrive() {
  return driveConectado() ? conta : null;
}

async function buscarConta() {
  try {
    const resposta = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!resposta.ok) return null;
    const dados = await resposta.json();
    return { email: dados.email || "", nome: dados.name || "" };
  } catch {
    return null;
  }
}

export async function conectarDrive(silencioso = false) {
  if (!driveConfigurado()) {
    throw new Error("Backup no Drive ainda não configurado neste endereço.");
  }
  if (driveConectado()) return conta;
  await carregarGis();
  await new Promise((resolve, reject) => {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: DRIVE_CLIENT_ID,
      scope: ESCOPO,
      // Reconectar na mesma conta já autorizada, sem trocar sem querer.
      hint: conta?.email || undefined,
      callback: (resposta) => {
        if (resposta.error) {
          reject(new Error("Autorização do Drive não concluída."));
          return;
        }
        accessToken = resposta.access_token;
        // Margem de um minuto para não usar token prestes a vencer.
        tokenExpiraEm = Date.now() + Math.max(0, (resposta.expires_in || 3600) - 60) * 1000;
        resolve();
      },
      error_callback: () => reject(new Error("Autorização do Drive não concluída.")),
    });
    tokenClient.requestAccessToken({ prompt: silencioso || conta ? "" : "consent" });
  });
  conta = await buscarConta();
  return conta;
}

// Desconecta e revoga a autorização; a próxima conexão pede de novo.
export async function desconectarDrive() {
  const token = accessToken;
  accessToken = null;
  tokenExpiraEm = 0;
  conta = null;
  if (token && window.google?.accounts?.oauth2?.revoke) {
    await new Promise((resolve) => {
      window.google.accounts.oauth2.revoke(token, () => resolve());
    });
  }
}

async function chamarDrive(url, opcoes = {}, jaReconectou = false) {
  const resposta = await fetch(url, {
    ...opcoes,
    headers: { Authorization: `Bearer ${accessToken}`, ...(opcoes.headers || {}) },
  });
  if (resposta.status === 401 && !jaReconectou) {
    // Token vencido: reconecta e repete a mesma chamada uma vez,
    // sem a pessoa perder o envio e ter de tocar de novo.
    accessToken = null;
    tokenExpiraEm = 0;
    await conectarDrive();
    return chamarDrive(url, opcoes, true);
  }
  if (!resposta.ok) {
    const erro = new Error(
      resposta.status === 401
        ? "A autorização do Drive venceu. Conecte de novo."
        : "O Drive recusou o envio. Tente de novo.",
    );
    erro.status = resposta.status;
    throw erro;
  }
  return resposta;
}

async function pastaDoApp() {
  const busca = new URLSearchParams({
    q: `name = '${PASTA}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    fields: "files(id,name,createdTime)",
    // Pasta duplicada com o mesmo nome: usa sempre a mais antiga,
    // em vez de alternar entre elas ou criar outra.
    orderBy: "createdTime",
    spaces: "drive",
  });
  const resposta = await chamarDrive(`https://www.googleapis.com/drive/v3/files?${busca}`);
  const dados = await resposta.json();
  if (dados.files?.length) return dados.files[0].id;
  const criada = await chamarDrive("https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: PASTA, mimeType: "application/vnd.google-apps.folder" }),
  });
  return (await criada.json()).id;
}

async function enviarUmaVez(backup, nomeArquivo) {
  const pastaId = await pastaDoApp();
  const fronteira = "meus-plantoes-" + Date.now();
  const corpo =
    `--${fronteira}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify({ name: nomeArquivo, parents: [pastaId], mimeType: "application/json" }) +
    `\r\n--${fronteira}\r\nContent-Type: application/json\r\n\r\n` +
    JSON.stringify(backup, null, 2) +
    `\r\n--${fronteira}--`;
  const resposta = await chamarDrive(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name",
    {
      method: "POST",
      headers: { "Content-Type": `multipart/related; boundary=${fronteira}` },
      body: corpo,
    },
  );
  return resposta.json();
}

// Envia o backup (objeto) como arquivo novo na pasta do app.
// Backups anteriores nunca são apagados nem sobrescritos. Falha de
// rede ou do servidor repete uma vez; no pior caso sobra um backup
// duplicado na pasta, que é inofensivo perto de perder o envio.
export async function enviarBackupDrive(backup, nomeArquivo) {
  if (!driveConectado()) await conectarDrive();
  try {
    return await enviarUmaVez(backup, nomeArquivo);
  } catch (erro) {
    if (erro.status && erro.status < 500) throw erro;
    return enviarUmaVez(backup, nomeArquivo);
  }
}
