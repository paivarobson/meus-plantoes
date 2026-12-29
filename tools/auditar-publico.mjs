// Trava de privacidade do código público (D84): reprova valor
// pessoal, modelo de desconto de pessoa real e e-mail pessoal.
// Valores reais nunca entram nesta lista; só padrões genéricos.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const raiz = new URL("..", import.meta.url).pathname;
const proibidos = [
  /DESCONTOS_DEMONSTRATIVO/,
  /aj-desc-demonstrativo/,
  /Usar descontos do demonstrativo/,
  /[A-Za-z0-9._%+-]+@(hotmail|outlook|gmail)\.com/i,
  /configuracoesPendentes\/[A-Za-z0-9]{20,}/,
  // Nome pessoal só na exceção autorizada do rodapé (D76) e no
  // registro dela em Novidades e no teste do rodapé.
  /\b(Robson|Kettleyn)\b/,
];
const excecoesNome = ["index.html", "novidades.js", "tests/rodape.test.mjs"];
const achados = [];
function andar(dir) {
  for (const nome of readdirSync(dir)) {
    if (nome === ".git" || nome === "node_modules") continue;
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) andar(caminho);
    else if (/\.(js|mjs|html|css|json|md|webmanifest|rules)$/.test(nome)) {
      const texto = readFileSync(caminho, "utf8");
      for (const padrao of proibidos)
        if (padrao.test(texto) && !caminho.endsWith("auditar-publico.mjs") && !caminho.endsWith("privacidade-publico.test.mjs") && !(String(padrao).includes("Robson") && excecoesNome.some((e) => caminho.endsWith(e))))
          achados.push(caminho.replace(raiz, "") + ": " + padrao);
    }
  }
}
andar(raiz);
if (achados.length) { console.error("Valores pessoais no código público:\n" + achados.join("\n")); process.exit(1); }
console.log(JSON.stringify({ auditoriaPublico: "ok", achados: [] }));
