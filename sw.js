// Service worker: depois de abrir uma vez com internet, o aplicativo
// abre offline; os dados sincronizam pelo Firestore quando a conexão
// volta. Estratégia: rede primeiro para o código (atualização chega
// rápido), com reserva no cache offline. O SDK do Firebase vem de
// gstatic.com e também é precarregado, senão a partida a frio offline
// ficava presa em "Carregando". Chamadas de dados ao Firebase e ao
// Google nunca passam por este cache, só os arquivos do SDK.
//
// O nome do cache deriva da VERSAO do app.js (fonte única de versão):
// subir a versão troca o cache sozinho, sem número manual aqui.

const PREFIXO_CACHE = "meus-plantoes-";
const ARQUIVOS = [
  ".",
  "index.html",
  "styles.css",
  "app.js", "novidades.js", "componentes.js",
  "regras.js",
  "feriados.js",
  "backup.js",
  "extras.js",
  "drive.js",
  "firebase-config.js",
  "manifest.webmanifest",
  "icons/icon.svg",
  "icons/icon-maskable.svg",
];
// Mesma base e versão que o app.js importa em iniciarFirebase.
const SDK_FIREBASE = [
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js",
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js",
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js",
];

let nomeCachePromise = null;
function nomeDoCache() {
  if (!nomeCachePromise) {
    nomeCachePromise = (async () => {
      try {
        const resposta = await fetch("app.js?atualizar=" + Date.now(), { cache: "no-store" });
        const texto = resposta.ok ? await resposta.text() : "";
        const versao = texto.match(/const VERSAO = "([^"]+)";/)?.[1];
        if (versao) return PREFIXO_CACHE + versao;
      } catch { /* offline: usa o cache que já existe */ }
      const existentes = (await caches.keys())
        .filter((c) => c.startsWith(PREFIXO_CACHE));
      return existentes.at(-1) || PREFIXO_CACHE + "sem-versao";
    })();
  }
  return nomeCachePromise;
}

async function limparCachesAntigos(nomeAtual) {
  const chaves = await caches.keys();
  const antigas = chaves.filter(
    (c) => c.startsWith(PREFIXO_CACHE) && c !== nomeAtual,
  );
  await Promise.all(antigas.map((c) => caches.delete(c)));
  return antigas.length > 0;
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(await nomeDoCache());
    // Arquivo a arquivo, tolerante: um arquivo faltando ou uma falha
    // de rede num item nunca derruba a instalação offline inteira.
    // O que faltar entra no cache no primeiro uso com internet.
    const guardar = (url) => cache.add(new Request(new URL(url, self.location.href), { cache: "reload" }));
    await Promise.allSettled([...ARQUIVOS, ...SDK_FIREBASE].map(guardar));
    // SDK é o que permite abrir a sessão offline: tenta de novo o
    // que faltou, sem derrubar a instalação se a rede falhar.
    for (const url of SDK_FIREBASE) {
      if (!(await cache.match(url))) {
        try { await guardar(url); } catch { /* entra no primeiro uso com internet */ }
      }
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const houveAtualizacao = await limparCachesAntigos(await nomeDoCache());
    await self.clients.claim();
    if (houveAtualizacao) {
      // Aba aberta com código velho: avisa para o app recarregar ou
      // mostrar aviso, em vez de misturar código velho com busca nova.
      const abas = await self.clients.matchAll({ type: "window" });
      for (const aba of abas) aba.postMessage({ tipo: "meus-plantoes-atualizado" });
    }
  })());
});

function respostaOffline() {
  return new Response(
    "<!DOCTYPE html><html lang=\"pt-BR\"><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">" +
    "<title>Meus Plantões</title><p>Sem conexão e sem cópia guardada " +
    "neste aparelho. Abra o Meus Plantões uma vez com internet para " +
    "ele passar a abrir offline.</p>",
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

// Navegação com marca de atualização (?atualizar=): nos segundos
// seguintes, todo arquivo do código é buscado fresco com endereço
// único, sem cópia velha do navegador nem da entrega da página.
// Sem isso, Atualizar agora recarregava e voltava a versão antiga,
// com o aviso persistindo em laço.
let atualizacaoForcadaAte = 0;

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return;
  const ehSdk = url.origin === "https://www.gstatic.com"
    && url.pathname.startsWith("/firebasejs/");
  if (url.origin !== self.location.origin && !ehSdk) return;

  event.respondWith((async () => {
    const nome = await nomeDoCache();
    const cache = await caches.open(nome);
    if (ehSdk) {
      // SDK tem versão fixa no endereço: cache primeiro, rede só se faltar.
      const emCache = await cache.match(event.request);
      if (emCache) return emCache;
      // no-cache revalida com o servidor: fechar e reabrir pega a
      // versão nova antes de mostrar a tela, sem esperar o cache HTTP.
      const resposta = await fetch(event.request, { cache: "no-cache" });
      if (resposta.ok) await cache.put(event.request, resposta.clone());
      return resposta;
    }
    try {
      // no-store busca direto na rede: fechar e reabrir pega a
      // versão nova antes de mostrar a tela, sem esperar o cache HTTP.
      if (event.request.mode === "navigate" && url.searchParams.has("atualizar"))
        atualizacaoForcadaAte = Date.now() + 60000;
      const forcada = Date.now() < atualizacaoForcadaAte;
      const alvo = forcada
        ? url.pathname + "?atualizar=" + Date.now()
        : event.request;
      // Rede lenta ou sem internet de verdade não trava a abertura:
      // espera curta e cai para a cópia guardada (D117). Atualização
      // forçada continua esperando a rede, para não voltar código velho.
      const buscar = fetch(alvo, { cache: "no-store" });
      const resposta = forcada ? await buscar : await Promise.race([
        buscar,
        new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error("timeout")), 2500)),
      ]);
      // Só guarda resposta boa: erro do servidor não vira "offline".
      if (resposta.ok) await cache.put(event.request, resposta.clone());
      limparCachesAntigos(nome).catch(() => {});
      return resposta;
    } catch {
      const emCache = await cache.match(event.request)
        || await caches.match(event.request);
      if (emCache) return emCache;
      // Reserva com a página só para navegação; arquivo que falta
      // responde erro, sem mascarar com HTML.
      if (event.request.mode === "navigate") {
        return (await cache.match("index.html")) || respostaOffline();
      }
      return new Response("Sem conexão.", { status: 504 });
    }
  })());
});
