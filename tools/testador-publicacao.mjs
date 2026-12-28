// Testador de publicação do Meus Plantões público.
// Uso: node tools/testador-publicacao.mjs [--sem-testes-locais]
// Confere, sem tocar em dado real: testes locais, página e arquivos no
// endereço público, manifesto, service worker (offline) e regras do
// Firestore publicadas no repositório (isolamento estático).
// Sai com código 1 e lista os defeitos se algo falhar; silêncio útil se passar.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const BASE = "https://paivarobson.github.io/meus-plantoes/";
const defeitos = [];
const ok = [];
const semLocais = process.argv.includes("--sem-testes-locais");
try { execFileSync("node", ["tools/auditar-publico.mjs"], { stdio: "pipe" }); ok.push("auditoria de privacidade do código público"); }
catch (e) { defeitos.push("auditoria de privacidade: " + String(e.stdout || e.stderr || e.message).slice(-800)); }

if (!semLocais) {
  try {
    execFileSync("node", ["--test", "tests/*.test.mjs"], { shell: true, stdio: "pipe" });
    ok.push("testes locais");
  } catch (e) {
    defeitos.push("testes locais falharam: " + String(e.stdout || e.message).slice(-800));
  }
}

async function pegar(caminho) {
  const r = await fetch(BASE + caminho, { cache: "no-store" });
  if (!r.ok) throw new Error(caminho + " respondeu " + r.status);
  return r.text();
}

let index = "", sw = "", appJs = "", manifesto = null;
for (const arq of ["index.html", "app.js", "styles.css", "sw.js", "manifest.webmanifest", "icons/icon.svg"]) {
  try {
    const txt = await pegar(arq);
    if (arq === "index.html") index = txt;
    if (arq === "sw.js") sw = txt;
    if (arq === "app.js") appJs = txt;
    if (arq === "manifest.webmanifest") manifesto = JSON.parse(txt);
    ok.push(arq + " no ar");
  } catch (e) { defeitos.push(e.message); }
}

if (manifesto) {
  for (const campo of ["name", "start_url", "display", "icons"])
    if (!manifesto[campo]) defeitos.push("manifesto sem " + campo);
  for (const icone of manifesto.icons || []) {
    if (icone.src.startsWith("data:")) continue;
    try { await pegar(icone.src.replace(/^\.\//, "")); }
    catch (e) { defeitos.push("ícone do manifesto: " + e.message); }
  }
}
const versaoLocal = readFileSync(new URL("../app.js", import.meta.url), "utf8").match(/const VERSAO = "([^"]+)"/)?.[1];
const versaoNoAr = appJs.match(/const VERSAO = "([^"]+)"/)?.[1];
if (appJs && versaoNoAr !== versaoLocal)
  defeitos.push("app.js no ar serve " + versaoNoAr + ", local é " + versaoLocal + " (publicação ainda propagando?)");
if (sw && /cache\.addAll/.test(sw)) defeitos.push("sw.js usa cache.addAll: um arquivo faltando derruba o offline");
if (index && !/manifest/.test(index)) defeitos.push("index.html sem manifesto");
if (appJs && /addEventListener\("click", abrirIrParaMes\)/.test(appJs))
  defeitos.push("seletor de mês/ano recebe o evento do clique como ano (NaN/[object PointerEvent])");
if (appJs && !/Number\.isInteger\(anoRascunho\)/.test(appJs))
  defeitos.push("seletor de mês/ano sem proteção de ano inteiro");

try {
  const regras = readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
  if (!/allow list: if false/.test(regras)) defeitos.push("regras: listagem de users não está negada");
  if (!/match \/\{document=\*\*\}/.test(regras)) defeitos.push("regras: coleção desconhecida não está fechada");
  ok.push("regras conferidas (estático)");
} catch (e) { defeitos.push("regras ilegíveis: " + e.message); }

console.log(JSON.stringify({ base: BASE, ok, defeitos }, null, 2));
process.exit(defeitos.length ? 1 : 0);
