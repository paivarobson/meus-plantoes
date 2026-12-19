// Backup no Google Drive da própria pessoa, via Google Identity
// Services, escopo drive.file: o aplicativo só enxerga os arquivos que
// ele mesmo criou no Drive dela, nada além disso.
//
// Fluxo: conectar (a pessoa autoriza na conta Google dela) e enviar o
// backup (cria o arquivo numa pasta "Meus Plantões" criada pelo app).
// O token fica só na memória da aba; nada é guardado no servidor.

import { DRIVE_CLIENT_ID, driveConfigurado } from "./firebase-config.js";

const ESCOPO = "https://www.googleapis.com/auth/drive.file";
const PASTA = "Meus Plantões";

let tokenClient = null;
let accessToken = null;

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
  return !!accessToken;
}

export async function conectarDrive() {
  if (!driveConfigurado()) {
    throw new Error("Backup no Drive ainda não configurado neste endereço.");
  }
  await carregarGis();
  return new Promise((resolve, reject) => {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: DRIVE_CLIENT_ID,
      scope: ESCOPO,
      callback: (resposta) => {
        if (resposta.error) {
          reject(new Error("Autorização do Drive não concluída."));
          return;
        }
        accessToken = resposta.access_token;
        resolve();
      },
      error_callback: () => reject(new Error("Autorização do Drive não concluída.")),
    });
    tokenClient.requestAccessToken({ prompt: accessToken ? "" : "consent" });
  });
}

async function chamarDrive(url, opcoes = {}) {
  const resposta = await fetch(url, {
    ...opcoes,
    headers: { Authorization: `Bearer ${accessToken}`, ...(opcoes.headers || {}) },
  });
  if (resposta.status === 401) {
    accessToken = null;
    throw new Error("A autorização do Drive venceu. Conecte de novo.");
  }
  if (!resposta.ok) throw new Error("O Drive recusou o envio. Tente de novo.");
  return resposta;
}

async function pastaDoApp() {
  const busca = new URLSearchParams({
    q: `name = '${PASTA}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    fields: "files(id,name)",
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

// Envia o backup (objeto) como arquivo novo na pasta do app.
// Backups anteriores nunca são apagados nem sobrescritos.
export async function enviarBackupDrive(backup, nomeArquivo) {
  if (!accessToken) await conectarDrive();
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
