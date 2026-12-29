import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { POR_PAGINA, ADMIN_POR_PAGINA, fmtDataCurta, campoBusca, campoData, campoDiaMes, campoHora, camposNomeSobrenome, secaoCadastroPlantao, TIPOS_CADASTRO_PLANTAO, botaoMostrarMais, itemClicavel } from "../componentes.js";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");

test("componentes únicos: mudar um lugar muda todos (D67)", () => {
  assert.equal(POR_PAGINA, 20);
  assert.equal(ADMIN_POR_PAGINA, 10);
  assert.equal(fmtDataCurta("2026-12-28"), "28/12/2026");
  assert.match(campoBusca({ id: "x", rotulo: "Buscar", valor: "a" }), /type="search" id="x"/);
  assert.match(botaoMostrarMais({ id: "y" }), /class="botao mostrar-mais"[^>]*>Mostrar mais</);
  assert.equal(botaoMostrarMais({ mostrar: false }), "");
  assert.match(itemClicavel({ titulo: "Valores", atributos: 'data-ir="valores"' }), /item-clicavel/);
  // Nenhuma tela monta o padrão à mão fora de componentes.js.
  assert.doesNotMatch(app, /Mostrar mais<\/button>/);
  assert.doesNotMatch(app, /type="search"/);
  assert.doesNotMatch(app, /function fmtData|function esc\(|hist-mais/);
  assert.match(app, /from "\.\/componentes\.js"/);
  assert.match(css, /\.mostrar-mais\{/);
  assert.doesNotMatch(css, /hist-mais/);
  assert.match(sw, /"componentes\.js"/); // offline precarrega o componente
});

test("campo editável claro, somente leitura distinto, padrão único (D92)", () => {
  // Todo campo gerado pelo componente nasce no padrão único.
  for (const html of [campoBusca({ id: "b", rotulo: "Buscar" }), campoData("d"),
    campoDiaMes("dm"), campoHora("h", "07:00"),
    camposNomeSobrenome({ prefixo: "p" })])
    assert.match(html, /class="campo-editavel"/);
  // Editável claro com borda forte; cinza antigo fora dos campos.
  assert.match(css, /--campo-fundo:#ffffff;--campo-borda:#7fa3a0/);
  assert.match(css, /--campo-fundo:#22363c;--campo-borda:#6f9296/);
  assert.doesNotMatch(css, /input,select,textarea\{[^}]*background:#f2f7f6/);
  assert.match(css, /\.campo-editavel,\ninput:not\(\[type="checkbox"\]\)/);
  assert.match(css, /background:var\(--campo-fundo\);border:1\.5px solid var\(--campo-borda\)/);
  // Somente leitura e desativado: cinza tracejado, texto suave,
  // cursor próprio, sem sombra de editável.
  assert.match(css, /input\[readonly\],textarea\[readonly\][^}]*background:var\(--campo-leitura-fundo\);border:1\.5px dashed/);
  assert.match(css, /input:disabled,select:disabled,textarea:disabled[^}]*cursor:not-allowed/);
  assert.match(css, /--campo-leitura-fundo:#e9eeee/);
  // Foco continua visível no padrão único.
  assert.match(css, /select:focus,textarea:focus\{\n  border-color:var\(--destaque\);outline:2px solid var\(--destaque\)/);
});

test("cadastro de plantão: opções nas cores do calendário, componentizado (D93)", () => {
  assert.deepEqual(Object.keys(TIPOS_CADASTRO_PLANTAO), ["original", "extra", "troca", "cedido"]);
  for (const tipo of Object.keys(TIPOS_CADASTRO_PLANTAO)) {
    const html = secaoCadastroPlantao({ tipo, conteudo: "<p>x</p>" });
    assert.match(html, new RegExp(`class="dia-acao dia-acao-${tipo}"`));
    assert.match(html, new RegExp(`<i class="amostra ${tipo}"`));
  }
  assert.match(secaoCadastroPlantao({ tipo: "troca" }), />⇄<\/i><h3>Troca<\/h3>/);
  assert.match(secaoCadastroPlantao({ tipo: "original" }), /<h3>Plantão original<\/h3>/);
  // Tela usa o componente nas quatro opções, sem seção montada à mão,
  // e os ids de ação continuam os mesmos.
  for (const tipo of ["original", "extra", "troca", "cedido"])
    assert.match(app, new RegExp(`secaoCadastroPlantao\\(\\{ tipo: "${tipo}"`));
  assert.doesNotMatch(app, /<section class="dia-acao">/);
  for (const id of ["acao-original", "acao-extra", "acao-troca", "acao-ceder"])
    assert.match(app, new RegExp(`id="${id}"`));
  assert.match(app, /campoData\("acao-troca-outro"\)/);
  // Cor de cada opção é a cor do tipo no calendário.
  assert.match(css, /\.dia-acao-original\{[^}]*var\(--original\)/);
  assert.match(css, /\.dia-acao-extra\{[^}]*var\(--extra\)/);
  assert.match(css, /\.dia-acao-troca\{[^}]*var\(--troca\)/);
  assert.match(css, /\.dia-acao-cedido\{border-left:6px dashed #a98f6d;[^}]*var\(--cedido\)/);
  assert.match(css, /\.botao-acao-original\{background:var\(--original\)/);
  assert.match(css, /\.botao-acao-cedido\{background:var\(--cedido\);border:1\.5px dashed/);
});

test("detalhe da troca enxuto, outro dia clicável sem duplicar (D94)", async () => {
  const { descricaoCurtaTroca, botaoOutroDiaTroca } = await import("../componentes.js");
  assert.equal(descricaoCurtaTroca({ folga: true, colega: "Colega fictícia", tempo: "passado" }),
    "Ficou de folga, plantão trocado com Colega fictícia.");
  assert.equal(descricaoCurtaTroca({ folga: true, colega: "Colega fictícia", tempo: "hoje" }),
    "Está de folga, plantão trocado com Colega fictícia.");
  assert.equal(descricaoCurtaTroca({ folga: true, tempo: "futuro" }),
    "Ficará de folga, plantão trocado.");
  assert.equal(descricaoCurtaTroca({ colega: "Colega fictícia", turno: "diurno", tempo: "passado" }),
    "Trabalhou em plantão de troca, diurno com Colega fictícia.");
  assert.equal(descricaoCurtaTroca({ colega: "Colega fictícia", turno: "diurno", tempo: "hoje" }),
    "Trabalha em plantão de troca, diurno com Colega fictícia.");
  assert.equal(descricaoCurtaTroca({ colega: "Colega fictícia", turno: "diurno", tempo: "futuro" }),
    "Trabalhará em plantão de troca, diurno com Colega fictícia.");
  const botao = botaoOutroDiaTroca({ folga: true, data: "28/12/2026" });
  assert.match(botao, /class="botao botao-outro-troca" id="dia-outro-troca"/);
  assert.match(botao, /Trabalha hoje, 28\/12\/2026/);
  assert.match(botaoOutroDiaTroca({ folga: true, data: "28/12/2026", tempo: "passado" }), /Trabalhou em 28\/12\/2026/);
  assert.match(botaoOutroDiaTroca({ folga: true, data: "28/12/2026", tempo: "futuro" }), /Trabalhará em 28\/12\/2026/);
  assert.match(botaoOutroDiaTroca({ data: "28/12/2026", tempo: "passado" }), /Ficou de folga em 28\/12\/2026/);
  assert.match(botaoOutroDiaTroca({ data: "28/12/2026", tempo: "hoje" }), /Está de folga hoje, 28\/12\/2026/);
  assert.match(botaoOutroDiaTroca({ data: "28/12/2026", tempo: "futuro" }), /Ficará de folga em 28\/12\/2026/);
  assert.equal((botao.match(/28\/12\/2026/g) || []).length, 1);
  assert.equal(botaoOutroDiaTroca({}), "");
  // Frase antiga longa e data duplicada fora do detalhe.
  assert.doesNotMatch(app, /Folga neste dia\. Dia da sua escala trocado/);
  assert.doesNotMatch(app, /Em troca, trabalha em/);
  assert.doesNotMatch(app, /Plantão recebido em troca/);
  assert.match(app, /descricaoCurtaTroca\(\{ folga: true, colega: mov\.colega, tempo:/);
  assert.match(app, /botaoOutroDiaTroca\(\{ folga: tipo === "cedido"/);
  assert.match(app, /mov\.tipo !== "troca"\) descricao \+= ` Com/);
  // Botão na cor da troca e selo da folga por troca no padrão do tipo.
  assert.match(css, /\.botao-outro-troca\{[^}]*background:var\(--troca\)/);
  assert.match(css, /\.dia-detalhe\.trocado \.dia-selo\{background:var\(--folga\);border:1px dashed/);
});

test("textos redundantes fora das telas (D96)", () => {
  for (const texto of [/Você não trabalha neste dia/, /continua guardada/,
    /Para ceder ou trocar este dia, desfaça/, /Descanso só alerta/,
    /Mais recente primeiro/, /Mostrando poucos por vez/,
    /Importar mostra prévia/, /Calendário padrão é a agenda/,
    /Eventos encadeados por hash/])
    assert.doesNotMatch(app, texto);
  assert.match(app, /descricao = "Plantão cedido\."/);
  assert.match(app, /\$\{descricao \? `<p class="dia-descricao">/);
});
