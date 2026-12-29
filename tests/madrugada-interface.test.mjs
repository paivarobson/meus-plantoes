// Achados da madrugada 23, 24, 27, 28, 29 (parte HTML/CSS), 30, 31 e 33:
// offline de partida a frio, atualização, contraste claro/escuro,
// desktop e alvos de toque, modal no HTML/CSS, PWA, Drive e README.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";

const ler = (arquivo) => readFileSync(new URL(`../${arquivo}`, import.meta.url), "utf8");
const css = ler("styles.css");
const html = ler("index.html");
const sw = ler("sw.js");
const drive = ler("drive.js");
const readme = ler("README.md");

function luminancia(hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contraste(a, b) {
  const [maior, menor] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (maior + 0.05) / (menor + 0.05);
}
function variaveis(bloco) {
  return Object.fromEntries(
    [...bloco.matchAll(/--([\w-]+):(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]),
  );
}

test("27/28: contraste de pelo menos 4,5 para 1 no claro e no escuro", () => {
  const final = css.slice(css.indexOf("Correções da madrugada"));
  const claro = variaveis(final.slice(0, final.indexOf("@media (prefers-color-scheme:dark)")));
  const escuro = variaveis(final.slice(final.indexOf("@media (prefers-color-scheme:dark)")));
  // Base do protótipo simples, conferida no próprio CSS.
  assert.match(css, /--fundo:#eef3f2;--cartao:#fff;--texto:#14272b/);
  assert.match(css, /--fundo:#0c1416;--cartao:#162226;--texto:#e8f2f1/);

  const paresClaro = [
    [claro["texto-suave"], "#ffffff"], [claro["texto-suave"], "#eef3f2"],
    [claro.fora, "#eef3f2"],
    ["#14272b", "#f6c3cf"], ["#14272b", "#b9d6f2"], ["#14272b", "#d8c6f0"],
    ["#14272b", "#d3e9c8"], [claro["texto-suave"], "#f3ece2"],
    [claro["aviso-texto"], claro["aviso-fundo"]],
  ];
  const paresEscuro = [
    ...["original", "extra", "troca", "folga", "cedido",
      "alerta-amarelo", "alerta-vermelho"].map((v) => ["#e8f2f1", escuro[v]]),
    ["#9db4b6", escuro.cedido],
    [escuro.erro, "#162226"],
    [escuro.fora, "#0c1416"],
    [escuro["aviso-texto"], escuro["aviso-fundo"]],
  ];
  for (const [texto, fundo] of [...paresClaro, ...paresEscuro]) {
    assert.ok(contraste(texto, fundo) >= 4.5, `${texto} sobre ${fundo}: ${contraste(texto, fundo).toFixed(2)}`);
  }
});

test("28: coluna central no desktop e alvos de toque de pelo menos 44px", () => {
  const final = css.slice(css.indexOf("Correções da madrugada"));
  assert.match(final, /\.coluna\{max-width:520px\}/);
  assert.match(final, /\.topo\{max-width:520px/);
  assert.match(final, /\.folha\{\s*max-width:560px;/);
  for (const seletor of [".seta", ".visao button", ".hoje-btn", ".abas button",
    ".botao-pequeno", ".link-botao", ".rodape-feedback",
    ".cal-cabecalho .mes", "details.secao summary", ".interruptor"]) {
    const regra = final.match(new RegExp(
      seletor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\{[^}]*\\}",
    ))?.[0] || "";
    assert.match(regra, /(?:min-height|height):44px/, seletor);
  }
});

test("29 (HTML/CSS): h1, região viva só no aviso, folha focável e foco visível", () => {
  assert.match(html, /<h1>Meus Plantões<\/h1>/);
  assert.doesNotMatch(html, /<main[^>]*aria-live/);
  assert.match(html, /id="aviso"[^>]*role="status"[^>]*aria-live="polite"/);
  assert.match(html, /role="dialog" aria-modal="true" aria-labelledby="folha-titulo" aria-describedby="folha-ajuda-fechar" tabindex="-1"/);
  assert.match(css, /:focus-visible\{outline:3px solid var\(--destaque\)/);
  assert.match(css, /\.visao button\[aria-pressed="true"\]/);
  assert.match(css, /body:has\(\.folha-fundo:not\(\[hidden\]\)\)\{overflow:hidden\}/);
});

test("30: PWA com cores atuais, color-scheme, área segura, dvh e ícones PNG embutidos", () => {
  assert.match(html, /<meta name="color-scheme" content="light dark">/);
  assert.match(html, /theme-color" media="\(prefers-color-scheme: light\)" content="#0c6b63"/);
  assert.match(html, /theme-color" media="\(prefers-color-scheme: dark\)" content="#0c1416"/);
  assert.match(html, /apple-touch-icon[^>]*href="data:image\/png;base64,/);
  assert.match(css, /color-scheme:light dark/);
  assert.match(css, /max-height:92dvh/);
  assert.match(css, /\.aviso\{[^}]*env\(safe-area-inset-bottom\)/s);
  assert.match(css, /\.folha\{[^}]*env\(safe-area-inset-bottom\)/s);
  assert.match(css, /\.rodape\{[^}]*env\(safe-area-inset-bottom\)/s);

  assert.match(html, /<title>Meus Plantões<\/title>/);
  assert.match(html, /name="application-name" content="Meus Plantões"/);
  assert.match(html, /name="apple-mobile-web-app-title" content="Meus Plantões"/);
  const manifesto = JSON.parse(ler("manifest.webmanifest"));
  assert.equal(manifesto.name, "Meus Plantões");
  assert.equal(manifesto.short_name, "Meus Plantões");
  assert.equal(manifesto.background_color, "#eef3f2");
  assert.equal(manifesto.theme_color, "#0c6b63");
  for (const icone of manifesto.icons) {
    if (icone.type === "image/png") {
      // PNG embutido como texto: o envio ao GitHub só aceita UTF-8,
      // arquivo PNG solto retornava 404 no endereço publicado.
      assert.match(icone.src, /^data:image\/png;base64,/);
    } else {
      assert.ok(existsSync(new URL(`../${icone.src}`, import.meta.url)), icone.src);
    }
  }
  // Instalação do cache tolerante, arquivo a arquivo.
  assert.doesNotMatch(sw, /cache\.addAll/);
  assert.match(sw, /Promise\.allSettled\(\s*\[\.\.\.ARQUIVOS, \.\.\.SDK_FIREBASE\]/);
  assert.doesNotMatch(sw, /icons\/[^"]+\.png/);
});

// Service worker executado com mocks: precarrega o SDK, deriva o nome
// do cache da versão, só guarda resposta boa e só usa a página como
// reserva de navegação.
async function montarSw() {
  const ouvintes = {};
  const cachesMapa = new Map();
  const mensagens = [];
  let rede = async (url) => new Response(
    String(url).includes("app.js") ? 'const VERSAO = "1.2.20261219.0615";' : "ok",
    { status: 200 },
  );
  const normalizar = (pedido) => new URL(
    typeof pedido === "string" ? pedido : pedido.url,
    "https://exemplo.test/",
  ).href;
  const abrirCache = (nome) => {
    if (!cachesMapa.has(nome)) cachesMapa.set(nome, new Map());
    const mapa = cachesMapa.get(nome);
    return {
      add: async (url) => { mapa.set(normalizar(url), await rede(normalizar(url))); },
      addAll: async (urls) => { for (const url of urls) await abrirCache(nome).add(url); },
      put: async (pedido, resposta) => { mapa.set(normalizar(pedido), resposta); },
      match: async (pedido) => mapa.get(normalizar(pedido))?.clone(),
    };
  };
  const contexto = {
    console, URL, Response, Request, Promise,
    fetch: (pedido) => rede(typeof pedido === "string" ? pedido : pedido.url),
    caches: {
      open: async (nome) => abrirCache(nome),
      keys: async () => [...cachesMapa.keys()],
      delete: async (nome) => cachesMapa.delete(nome),
      match: async (pedido) => {
        for (const nome of cachesMapa.keys()) {
          const achado = await abrirCache(nome).match(pedido);
          if (achado) return achado;
        }
        return undefined;
      },
    },
    self: {
      location: { origin: "https://exemplo.test", href: "https://exemplo.test/sw.js" },
      addEventListener: (nome, fn) => { ouvintes[nome] = fn; },
      skipWaiting: async () => {},
      clients: {
        claim: async () => {},
        matchAll: async () => [{ postMessage: (m) => mensagens.push(m) }],
      },
    },
  };
  vm.createContext(contexto);
  vm.runInContext(sw, contexto);
  const disparar = async (nome, evento = {}) => {
    let promessa;
    ouvintes[nome]({ waitUntil: (p) => { promessa = p; },
      respondWith: (p) => { promessa = p; }, ...evento });
    return promessa;
  };
  return { disparar, cachesMapa, mensagens,
    mudarRede: (fn) => { rede = fn; } };
}

test("23/24: SW precarrega SDK, cache deriva da versão e avisa aba aberta", async () => {
  const baseApp = ler("app.js").match(/const base = "(https:\/\/www\.gstatic\.com\/firebasejs\/[^"]+)"/)?.[1];
  assert.ok(baseApp && sw.includes(baseApp), "SW e app.js com o mesmo SDK");

  const { disparar, cachesMapa, mensagens } = await montarSw();
  cachesMapa.set("meus-plantoes-velho", new Map());
  await disparar("install");
  const nome = "meus-plantoes-1.2.20261219.0615";
  assert.ok(cachesMapa.has(nome), [...cachesMapa.keys()].join(","));
  const guardados = [...cachesMapa.get(nome).keys()];
  for (const arquivo of ["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"]) {
    assert.ok(guardados.some((u) => u.includes(arquivo)), arquivo);
  }
  await disparar("activate");
  assert.ok(!cachesMapa.has("meus-plantoes-velho"));
  assert.equal(mensagens.length, 1);
  assert.equal(mensagens[0].tipo, "meus-plantoes-atualizado");
});

test("23: SW só guarda resposta boa e reserva de página só na navegação", async () => {
  const { disparar, cachesMapa, mudarRede } = await montarSw();
  await disparar("install");
  const nome = "meus-plantoes-1.2.20261219.0615";

  mudarRede(async () => new Response("erro", { status: 500 }));
  const erro = await disparar("fetch", { request: {
    url: "https://exemplo.test/styles.css", method: "GET", mode: "cors",
  } });
  assert.equal(erro.status, 500);
  assert.equal(await erro.text(), "erro");

  mudarRede(async () => { throw new Error("offline"); });
  const arquivo = await disparar("fetch", { request: {
    url: "https://exemplo.test/falta.js", method: "GET", mode: "cors",
  } });
  assert.equal(arquivo.status, 504);
  const navegacao = await disparar("fetch", { request: {
    url: "https://exemplo.test/alguma-rota", method: "GET", mode: "navigate",
  } });
  assert.equal(navegacao.status, 200);
  assert.ok(cachesMapa.get(nome).has("https://exemplo.test/index.html"));
});

test("31: Drive reconecta uma vez, mostra conta, desconecta e trata pasta duplicada", async () => {
  assert.match(drive, /export function contaDrive\(\)/);
  assert.match(drive, /export async function desconectarDrive\(\)/);
  assert.match(drive, /oauth2\.revoke/);
  assert.match(drive, /oauth2\/v3\/userinfo/);
  assert.match(drive, /resposta\.status === 401 && !jaReconectou/);
  assert.match(drive, /orderBy: "createdTime"/);
  assert.match(drive, /erro\.status && erro\.status < 500/);

  const modulo = await import("../drive.js");
  assert.equal(modulo.driveConectado(), false);
  assert.equal(modulo.contaDrive(), null);
  await modulo.desconectarDrive();
  assert.equal(modulo.driveProntoParaConfigurar(), true);
  await assert.rejects(modulo.conectarDrive(), /window is not defined|Não foi possível carregar/);
});

test("33: README acompanha código de convite, visão Lista e fonte única de versão", () => {
  assert.doesNotMatch(readme, /Linha do tempo/);
  assert.doesNotMatch(readme, /Convidar por\n?e-mail|convidar por e-mail/);
  assert.match(readme, /calendário \(Mês e Lista\)/);
  assert.match(readme, /código de convite/);
  assert.match(readme, /Fonte única: `VERSAO` no `app\.js`/);
  assert.match(readme, /service worker deriva o nome do cache/);
});
