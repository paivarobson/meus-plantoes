// Agente de regressão pré-publicação do Meus Plantões público (D51).
// Uso: node tools/agente-regressao.mjs [--url URL] [--excecao-urgente "motivo"]
// Portão antes de cada publicação oficial: testes locais, roteiro com
// conta de teste dedicada (nunca credencial oficial) e clique real em
// navegador (Chrome local via DevTools) nos controles seguros do
// inventário único tools/inventario-telas.json, tela a tela, com
// captura fiel por tela. Defeito = código de saída 1 = não publica.
// Controle destrutivo ou que grava/envia nunca é clicado: fica no
// relatório como não clicado, com motivo, nunca como passado.
// Correção urgente pequena pode pular o clique real só com
// --excecao-urgente "motivo", registrado no relatório.
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join } from "node:path";

const RAIZ = new URL("..", import.meta.url).pathname;
const args = process.argv.slice(2);
const excecao = args.includes("--excecao-urgente") ? args[args.indexOf("--excecao-urgente") + 1] || "" : "";
const urlArg = args.includes("--url") ? args[args.indexOf("--url") + 1] : "";
const VERSAO = (readFileSync(join(RAIZ, "app.js"), "utf8").match(/const VERSAO = "([^"]+)"/) || [])[1] || "sem-versao";
const SAIDA = join(homedir(), "workspace/meus-plantoes-evidencias", VERSAO, "regressao");
mkdirSync(SAIDA, { recursive: true });

const defeitos = [], passos = [], cobertura = [];
const conferir = (nome, ok, detalhe = "") => { passos.push(nome + (ok ? ": ok" : ": FALHOU " + detalhe)); if (!ok) defeitos.push(nome + " " + detalhe); };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// 1) Testes locais e roteiro com conta de teste.
for (const [nome, cmd] of [["testes locais", ["--test", "tests/*.test.mjs"]],
  ["roteiro conta de teste", ["tools/testador-roteiro.mjs"]]]) {
  try { execFileSync("node", cmd, { cwd: RAIZ, shell: nome === "testes locais", stdio: "pipe", timeout: 180000 }); conferir(nome, true); }
  catch (e) { conferir(nome, false, String(e.stdout || e.message).slice(-500)); }
}

// 2) Inventário: todo controle existe no código.
const inventario = JSON.parse(readFileSync(join(RAIZ, "tools/inventario-telas.json"), "utf8"));
const codigo = readFileSync(join(RAIZ, "app.js"), "utf8") + readFileSync(join(RAIZ, "index.html"), "utf8")
  + readFileSync(join(RAIZ, "componentes.js"), "utf8");
let totalControles = 0;
for (const tela of inventario.telas) for (const c of tela.controles) {
  totalControles++;
  // Id gerado pelo componente nome/sobrenome: prefixo no app e
  // sufixo -nome/-sobrenome em componentes.js.
  const gerado = (c.id.endsWith("-nome") || c.id.endsWith("-sobrenome"))
    && codigo.includes("camposNomeSobrenome") && codigo.includes(c.id.replace(/-(nome|sobrenome)$/, ""));
  if (!codigo.includes(c.id) && !gerado) defeitos.push("controle fora do código: " + tela.tela + "/" + c.id);
}
conferir("inventário no código (" + totalControles + " controles)", !defeitos.some((d) => d.startsWith("controle fora")));

// Controles que o clique real nunca aciona, com motivo.
const NAO_CLICAR = /sair|remover|confirmar|enviar|drive|importar|exportar|ics|google|esqueci|reenviar|ja-confirmei|convidar|usar-codigo|salvar|arquivo|atualizar-agora|ceder|extra$|troca$|desfazer|original$|adicionar-feriado|pular|feedback-imagem/;
const clicados = new Set(), vistos = new Set();

async function cliqueReal() {
  // Servidor local do código candidato, salvo --url.
  let servidor = null, base = urlArg;
  if (!base) {
    const tipos = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml" };
    servidor = createServer((req, res) => {
      const caminho = join(RAIZ, req.url === "/" ? "index.html" : req.url.split("?")[0]);
      try { res.writeHead(200, { "content-type": tipos[extname(caminho)] || "application/octet-stream" }); res.end(readFileSync(caminho)); }
      catch { res.writeHead(404); res.end(); }
    });
    await new Promise((r) => servidor.listen(0, "127.0.0.1", r));
    base = "http://127.0.0.1:" + servidor.address().port + "/";
  }
  const chromeBin = process.env.REGRESSAO_CHROME || ["/opt/meta-chromium/chrome", "/usr/bin/chromium", "/usr/bin/google-chrome"].find((b) => existsSync(b)) || "chromium";
  const porta = 9333;
  const chrome = spawn(chromeBin, ["--headless=new", "--no-sandbox", "--disable-gpu", "--remote-debugging-port=" + porta,
    "--user-data-dir=/tmp/regressao-meus-plantoes", "--window-size=412,915", "about:blank"], { stdio: "ignore" });
  try {
    let alvo = null;
    for (let i = 0; i < 50 && !alvo; i++) {
      await dormir(200);
      try { alvo = (await (await fetch("http://127.0.0.1:" + porta + "/json")).json()).find((t) => t.type === "page"); } catch {}
    }
    if (!alvo) throw new Error("navegador de clique real não abriu nesta máquina (defina REGRESSAO_CHROME ou rode pelo navegador do Muse); publicação oficial bloqueada até o clique real rodar");
    const ws = new WebSocket(alvo.webSocketDebuggerUrl);
    await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
    let id = 0; const pendentes = new Map(); const errosConsole = [];
    ws.onmessage = (m) => { const d = JSON.parse(m.data);
      if (d.id && pendentes.has(d.id)) { pendentes.get(d.id)(d); pendentes.delete(d.id); }
      if (d.method === "Runtime.exceptionThrown") errosConsole.push(d.params.exceptionDetails.text || "exceção");
      if (d.method === "Log.entryAdded" && d.params.entry.level === "error") errosConsole.push(d.params.entry.text);
    };
    const enviar = (method, params = {}) => new Promise((r) => { const i = ++id; pendentes.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const avaliar = async (expr) => {
      const r = await enviar("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.text);
      return r.result?.result?.value;
    };
    await enviar("Page.enable"); await enviar("Runtime.enable"); await enviar("Log.enable");
    const foto = async (nome) => {
      const r = await enviar("Page.captureScreenshot", { format: "png" });
      if (r.result?.data) writeFileSync(join(SAIDA, nome + ".png"), Buffer.from(r.result.data, "base64"));
    };
    const esperar = async (expr, rotulo) => {
      for (let i = 0; i < 60; i++) { if (await avaliar(expr)) return true; await dormir(500); }
      defeitos.push("espera esgotada: " + rotulo); return false;
    };
    const clicar = async (cid) => {
      const ok = await avaliar(`(()=>{const e=document.getElementById(${JSON.stringify(cid)});if(!e||e.hidden||e.offsetParent===null&&e.type!=="file")return false;e.scrollIntoView();e.click();return true})()`);
      if (ok) { clicados.add(cid); await dormir(600); }
      return ok;
    };
    const conferirTela = async (nome) => {
      const texto = await avaliar("document.body.innerText") || "";
      conferir("tela " + nome + " sem NaN/[object", !/NaN|\[object/.test(texto));
      await foto(nome);
      const ids = await avaliar("[...document.querySelectorAll('[id]')].map(e=>e.id)") || [];
      ids.forEach((i) => vistos.add(i));
    };

    await enviar("Page.navigate", { url: base });
    await esperar("!!document.getElementById('campo-email')", "tela entrar");
    await conferirTela("entrar");
    await clicar("btn-ver-senha"); await clicar("btn-modo"); await conferirTela("tenho-convite");
    await clicar("tab-espera"); await conferirTela("lista-espera");
    await clicar("btn-voltar-entrar");

    // Entrar com a usuária de teste dedicada (D42), nunca oficial.
    const cfg = JSON.parse(readFileSync(join(homedir(), ".config/meus-plantoes/testador.json"), "utf8"));
    if (!/teste/.test(cfg.usuaria.email)) throw new Error("conta de teste sem 'teste' no e-mail, recusado");
    await avaliar(`(()=>{const e=document.getElementById('campo-email'),s=document.getElementById('campo-senha');
      e.value=${JSON.stringify(cfg.usuaria.email)};s.value=${JSON.stringify(cfg.usuaria.senha)};
      e.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('input',{bubbles:true}));
      document.getElementById('form-entrar').requestSubmit();return true})()`);
    await esperar("!!document.getElementById('mes-titulo')", "calendário após entrar");
    await conferirTela("calendario-mes");
    await clicar("mes-titulo"); await conferirTela("seletor-mes-ano");
    await clicar("ano-anterior"); await clicar("ano-seguinte"); await clicar("ir-hoje");
    await clicar("mes-seguinte"); await clicar("mes-anterior"); await clicar("btn-hoje");
    // Detalhe de um dia (primeira célula clicável), sem gravar nada.
    await avaliar("(()=>{const d=document.querySelector('[data-dia],.dia');if(d)d.click();return !!d})()");
    await dormir(700); await conferirTela("detalhe-dia");
    await clicar("btn-fechar-popup");
    await clicar("btn-novidades"); await conferirTela("novidades"); await avaliar("document.getElementById('folha')?.click()");
    await dormir(400);
    await clicar("btn-feedback"); await conferirTela("feedback"); await avaliar("document.getElementById('folha')?.click()");
    await dormir(400);
    await clicar("btn-foto-perfil-topo"); await avaliar("document.querySelector('[data-perfil-opcao=conta]')?.click()"); await dormir(700); await conferirTela("conta");
    for (const rotulo of ["Valores", "Ajustes", "Histórico"]) {
      await avaliar(`(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().startsWith(${JSON.stringify(rotulo)}));if(b)b.click();return !!b})()`);
      await dormir(700); await conferirTela(rotulo.toLowerCase());
    }
    conferir("sem erro de console/exceção", errosConsole.length === 0, errosConsole.slice(0, 3).join(" | "));
    ws.close();
  } finally { chrome.kill(); if (servidor) servidor.close(); }
}

if (excecao) passos.push("clique real pulado por exceção urgente registrada: " + excecao);
else {
  try { await cliqueReal(); conferir("clique real tela a tela", true); }
  catch (e) { conferir("clique real tela a tela", false, e.message); }
}

for (const tela of inventario.telas) for (const c of tela.controles)
  cobertura.push({ tela: tela.tela, controle: c.id,
    estado: clicados.has(c.id) ? "clicado" : NAO_CLICAR.test(c.id) ? "nao-clicado-seguranca" : vistos.has(c.id) ? "visto-sem-clique" : "nao-alcancado-roteiro" });

const relatorio = { versao: VERSAO, quando: new Date().toISOString(), excecaoUrgente: excecao || null,
  passos, defeitos, coberturaResumo: Object.fromEntries([...new Set(cobertura.map((c) => c.estado))].map((s) => [s, cobertura.filter((c) => c.estado === s).length])),
  totalControles, cobertura };
writeFileSync(join(SAIDA, "relatorio.json"), JSON.stringify(relatorio, null, 2));
writeFileSync(join(SAIDA, "RELATORIO.md"),
  "# Regressão pré-publicação " + VERSAO + "\n\n" + passos.map((p) => "- " + p).join("\n") +
  "\n\nCobertura: " + JSON.stringify(relatorio.coberturaResumo) + " de " + totalControles + " controles.\n" +
  (defeitos.length ? "\nDEFEITOS (publicação bloqueada):\n" + defeitos.map((d) => "- " + d).join("\n") : "\nSem defeitos. Publicação liberada pelo agente.") + "\n");
console.log(JSON.stringify({ versao: VERSAO, defeitos, coberturaResumo: relatorio.coberturaResumo, relatorio: join(SAIDA, "RELATORIO.md") }, null, 2));
process.exit(defeitos.length ? 1 : 0);
