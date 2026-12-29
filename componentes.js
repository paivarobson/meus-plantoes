// Componentes e padrões únicos da interface (D67).
// Mudar um padrão aqui muda todas as telas que usam. Nenhuma tela
// monta à mão botão Mostrar mais, campo de busca, item clicável,
// data ou hora: usa estas funções. Campo gerado aqui nasce com a
// classe campo-editavel, padrão visual único do styles.css (D92):
// editável claro com borda forte, somente leitura cinza tracejado.
// Fechar popup é padrão único
// daqui (D82): X no topo, tocar fora, arrastar para baixo, voltar
// do aparelho e Esc; nenhum popup coloca Fechar próprio.

export const POR_PAGINA = 20; // histórico e auditoria, poucos por vez
export const ADMIN_POR_PAGINA = 10; // listas da Administração

// Versão exibida sem hora (D69/D105): interna completa
// maior.menor.AAAAMMDD.HHMM.identificador fica registrada; tela
// mostra maior.menor.AAAAMMDD.identificador. Identificador é a
// sequência da publicação no dia, começando em 1 a cada data e
// retroativo em todas as datas. Quando a sequência registrada do
// dia é conhecida, ela vale na exibição, mesmo se o identificador
// gravado numa versão antiga tiver saltado número.
export function versaoExibida(versao, sequencia) {
  const texto = String(versao || "").trim();
  const completa = texto.match(/^(\d+)\.(\d+)\.(\d{8})\.(\d{4})(?:\.(\d+))?$/);
  if (completa && sequencia) return `${completa[1]}.${completa[2]}.${completa[3]}.${sequencia}`;
  if (completa && completa[5]) return `${completa[1]}.${completa[2]}.${completa[3]}.${completa[5]}`;
  return texto;
}

export function esc(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const DIAS_SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira",
  "quinta-feira", "sexta-feira", "sábado"];

// Data sempre dia/mês/ano, hora sempre 24h, em qualquer aparelho.
export function fmtData(data) {
  const [a, m, d] = String(data).split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}
export function fmtDataCurta(data) {
  const [a, m, d] = String(data).split("-");
  return `${d}/${m}/${a}`;
}
export function diaSemana(data) {
  return DIAS_SEMANA[new Date(data + "T12:00:00Z").getUTCDay()];
}
export function tituloMes(mes) {
  const [a, m] = String(mes).split("-").map(Number);
  return `${MESES[m - 1][0].toUpperCase()}${MESES[m - 1].slice(1)} de ${a}`;
}
// Data completa: seletor de calendário do aparelho (D81). O campo
// de texto com máscara regrediu porque a máscara deixou de ser
// aplicada ao digitar e o iPhone mostrava 28122026 sem barras,
// travando a troca. Seletor nativo não depende de máscara nem de
// barra no teclado; o valor lido é aaaa-mm-dd.
export function campoData(id, valor = "") {
  return `<input class="campo-editavel" type="date" id="${id}" lang="pt-BR" autocomplete="off"
    aria-describedby="${id}-ajuda" value="${esc(valor)}">
    <small class="suave" id="${id}-ajuda">Toque para escolher a data no calendário do aparelho.</small>`;
}
// Dia e mês sem ano (feriado que repete todo ano): não cabe no
// seletor de data completa, então segue texto só com números e a
// barra entra sozinha pelo ouvinte global de data-mascara.
export function mascararDiaMes(texto) {
  const n = String(texto || "").replace(/\D/g, "").slice(0, 4);
  return n.length <= 2 ? n : `${n.slice(0, 2)}/${n.slice(2)}`;
}
export function campoDiaMes(id) {
  return `<input class="campo-editavel" type="text" id="${id}" inputmode="numeric" autocomplete="off"
    data-mascara="dia-mes" aria-describedby="${id}-ajuda"
    placeholder="dd/mm" pattern="[0-9]{2}/[0-9]{2}" maxlength="5">
    <small class="suave" id="${id}-ajuda">Digite só os números. Exemplo: 1508</small>`;
}
export function campoHora(id, valor) {
  return `<input class="campo-editavel" type="text" id="${id}" inputmode="numeric" autocomplete="off"
    placeholder="hh:mm" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" maxlength="5" value="${esc(valor)}">`;
}
// Lê o valor do seletor do aparelho (aaaa-mm-dd) e, por segurança,
// também dd/mm/aaaa e só números ddmmaaaa. Devolve aaaa-mm-dd.
export function lerDataBr(texto) {
  const t = String(texto || "").trim();
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const br = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/) || t.match(/^(\d{2})(\d{2})(\d{4})$/);
  if (!iso && !br) return "";
  const a = iso ? iso[1] : br[3], mes = iso ? iso[2] : br[2], d = iso ? iso[3] : br[1];
  const data = `${a}-${mes}-${d}`;
  const dt = new Date(data + "T12:00:00Z");
  return dt.getUTCDate() === Number(d) && dt.getUTCMonth() === Number(mes) - 1 ? data : "";
}
export function lerHoraBr(texto, padrao) {
  const m = String(texto || "").trim().match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  return m ? `${m[1]}:${m[2]}` : padrao;
}

// Busca única: mesmo campo, mesmo comportamento em toda lista.
export function campoBusca({ id, rotulo, placeholder = "", texto = "" }) {
  return `<label class="campo">${esc(rotulo)}
      <input class="campo-editavel" type="search" id="${id}" placeholder="${esc(placeholder)}" value="${esc(texto)}"></label>`;
}

// Mostrar mais único: sem número total, centralizado pelo CSS
// (.mostrar-mais). Retorna vazio quando não há mais nada.
export function botaoMostrarMais({ id = "", texto = "Mostrar mais", atributos = "", mostrar = true, pequeno = false } = {}) {
  if (!mostrar) return "";
  return `<button class="botao mostrar-mais${pequeno ? " botao-pequeno" : ""}" type="button"${id ? ` id="${id}"` : ""}${atributos ? " " + atributos : ""}>${esc(texto)}</button>`;
}

// Item clicável direto: item inteiro clicável com seta, sem botão
// Abrir ou Editar separado (D66).
export function itemClicavel({ titulo, detalhe = "", atributos = "" }) {
  return `<button class="item-conta item-clicavel" type="button" ${atributos}><span class="grow"><b>${esc(titulo)}</b>${detalhe ? `<small>${esc(detalhe)}</small>` : ""}</span><span class="item-seta" aria-hidden="true">›</span></button>`;
}

// Nome e sobrenome separados, os dois obrigatórios (D68). Grava
// junto como nome completo no perfil; a tela sempre separa.
export function separarNome(nomeCompleto) {
  const partes = String(nomeCompleto || "").trim().split(/\s+/).filter(Boolean);
  return { nome: partes[0] || "", sobrenome: partes.slice(1).join(" ") };
}
export function juntarNome(nome, sobrenome) {
  const n = String(nome || "").trim(), s = String(sobrenome || "").trim();
  return n && s ? `${n} ${s}`.slice(0, 120) : "";
}
export function nomeCompletoValido(nomeCompleto) {
  const { nome, sobrenome } = separarNome(nomeCompleto);
  return Boolean(juntarNome(nome, sobrenome));
}
export function camposNomeSobrenome({ prefixo, nome = "", sobrenome = "" }) {
  return `<div class="grade-campos">
        <label class="campo">Nome
          <input class="campo-editavel" type="text" id="${prefixo}-nome" autocomplete="given-name" maxlength="60" placeholder="Seu nome" value="${esc(nome)}" required>
        </label>
        <label class="campo">Sobrenome
          <input class="campo-editavel" type="text" id="${prefixo}-sobrenome" autocomplete="family-name" maxlength="60" placeholder="Seu sobrenome" value="${esc(sobrenome)}" required>
        </label>
      </div>`;
}

// Cadastro de plantão componentizado (D93): cada opção do detalhe
// do dia é uma seção única com a cor do tipo no calendário, chip
// igual ao da legenda e título. Original rosa, Extra azul, Troca
// roxa com ⇄, Cedido bege tracejado. Mudar aqui muda toda opção.
export const TIPOS_CADASTRO_PLANTAO = {
  original: { titulo: "Plantão original", simbolo: "" },
  extra: { titulo: "Extra", simbolo: "" },
  troca: { titulo: "Troca", simbolo: "⇄" },
  cedido: { titulo: "Cedido", simbolo: "" },
};
// Detalhe da troca enxuto (D94): frase curta com a pessoa, sem
// repetir a outra data. A data aparece uma vez só, no botão
// clicável do outro dia, na cor da troca do calendário.
// Tempo verbal pela data (D113): passado, hoje ou futuro, no
// detalhe e no botão do outro dia, trabalho e folga equivalentes.
export function descricaoCurtaTroca({ folga = false, colega = "", turno = "", tempo = "hoje" } = {}) {
  const com = String(colega || "").trim() ? ` com ${String(colega).trim()}` : "";
  if (folga) {
    const verbo = tempo === "passado" ? "Ficou de folga" : tempo === "futuro" ? "Ficará de folga" : "Está de folga";
    return `${verbo}, plantão trocado${com}.`;
  }
  const verbo = tempo === "passado" ? "Trabalhou" : tempo === "futuro" ? "Trabalhará" : "Trabalha";
  return `${verbo} em plantão de troca${turno ? `, ${turno}` : ""}${com}.`;
}
export function botaoOutroDiaTroca({ folga = false, data = "", tempo = "hoje" } = {}) {
  if (!data) return "";
  const rotulo = folga
    ? (tempo === "passado" ? `Trabalhou em ${data}` : tempo === "futuro" ? `Trabalhará em ${data}` : `Trabalha hoje, ${data}`)
    : (tempo === "passado" ? `Ficou de folga em ${data}` : tempo === "futuro" ? `Ficará de folga em ${data}` : `Está de folga hoje, ${data}`);
  return `<button class="botao botao-outro-troca" id="dia-outro-troca" type="button"><span aria-hidden="true">⇄</span> ${esc(rotulo)}</button>`;
}
export function secaoCadastroPlantao({ tipo, titulo = "", conteudo = "" }) {
  const t = TIPOS_CADASTRO_PLANTAO[tipo] ? tipo : "original";
  const padrao = TIPOS_CADASTRO_PLANTAO[t];
  return `<section class="dia-acao dia-acao-${t}">
          <div class="dia-acao-topo"><i class="amostra ${t}" aria-hidden="true">${padrao.simbolo}</i><h3>${esc(titulo || padrao.titulo)}</h3></div>
          ${conteudo}
        </section>`;
}

// Fechar popup único e componentizado (D82). A folha única do
// index recebe este cabeçalho; todo popup aberto por abrirFolha
// herda o mesmo X, a mesma alça de arrastar e a mesma ajuda para
// leitor de tela. Sem botão Fechar flutuante embaixo.
export const POPUP_ARRASTO_LIMIAR_PX = 90;
export const POPUP_ARRASTO_VELOCIDADE_PX_MS = 0.55;
export function deveFecharPopupArrasto({ deslocamento = 0, duracaoMs = 0 } = {}) {
  const d = Number(deslocamento) || 0;
  const velocidade = duracaoMs > 0 ? d / duracaoMs : 0;
  return d >= POPUP_ARRASTO_LIMIAR_PX
    || (d >= 36 && velocidade >= POPUP_ARRASTO_VELOCIDADE_PX_MS);
}
export function cabecalhoFecharPopup() {
  return `<div class="popup-topo" data-popup-arrasto>
      <span class="popup-alca" aria-hidden="true"></span>
      <button class="popup-fechar-x" id="btn-fechar-popup" type="button"
        aria-label="Fechar" title="Fechar"><svg class="popup-fechar-icone" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <span class="somente-leitor-tela" id="folha-ajuda-fechar">Para fechar, toque no X, toque fora, arraste para baixo ou use o voltar do aparelho.</span>
    </div>`;
}

// Descontos da folha componentizados (D98/D104): fonte única em Valores,
// sem duplicar em Ajustes. Cada desconto é cartão próprio com
// resumo, ativo, remover e campos editáveis em grade responsiva.
export function resumoDesconto(d = {}) {
  const nome = String(d.nome || "Desconto").trim() || "Desconto";
  if (d.tipo === "fixo") return Number.isFinite(d.valorCentavos) ? "Valor fixo" : "Valor fixo a preencher";
  if (d.tipo === "irrf") return "Tabela oficial sobre bruto menos INSS";
  const pct = Number.isFinite(d.percentual) ? String(d.percentual).replace(".", ",") + "%" : "Percentual a preencher";
  const base = d.baseCalculo === "apos_primeiro" || d.baseCalculo === "saldo" ? "saldo após o primeiro" : "bruto";
  return `${pct} sobre o ${base}`;
}
export function cartaoDescontoFolha(d = {}, i = 0) {
  const nome = String(d.nome || "Desconto").trim() || "Desconto";
  const ativo = d.ativo !== false;
  const valor = d.tipo === "irrf" ? String(Math.max(0, Math.floor(Number(d.dependentes) || 0)))
    : d.tipo === "fixo"
    ? (Number.isFinite(d.valorCentavos) ? (d.valorCentavos / 100).toFixed(2).replace(".", ",") : "")
    : (Number.isFinite(d.percentual) ? String(d.percentual).replace(".", ",") : "");
  return `<article class="desconto-cartao${ativo ? "" : " inativo"}" data-desconto-cartao="${i}">
    <div class="desconto-topo">
      <div class="desconto-identidade"><strong>${esc(nome)}</strong><small>${esc(resumoDesconto(d))}</small></div>
      <span class="desconto-selo">${ativo ? "Ativo" : "Inativo"}</span>
      <button class="desconto-remover" type="button" id="desc-remover-${i}" data-remover-desconto="${i}" aria-label="Remover ${esc(nome)}" title="Remover desconto">−</button>
    </div>
    <label class="campo">Nome<input class="campo-editavel" type="text" id="desc-nome-${i}" value="${esc(d.nome || "")}" autocomplete="off"></label>
    <div class="desconto-grade">
      <label class="campo">Tipo<select class="campo-editavel" id="desc-tipo-${i}">
        <option value="percentual" ${d.tipo !== "fixo" ? "selected" : ""}>Percentual</option>
        <option value="fixo" ${d.tipo === "fixo" ? "selected" : ""}>Valor fixo</option>
        <option value="irrf" ${d.tipo === "irrf" ? "selected" : ""}>IRRF, tabela oficial</option></select></label>
      <label class="campo" data-desconto-valor-rotulo="${i}">${d.tipo === "irrf" ? "Dependentes" : d.tipo === "fixo" ? "Valor (R$)" : "Percentual (%)"}<input class="campo-editavel" type="text" inputmode="decimal" id="desc-valor-${i}" value="${valor}" placeholder="0"></label>
    </div>
    <label class="campo" data-desconto-base="${i}" ${d.tipo === "fixo" || d.tipo === "irrf" ? "hidden" : ""}>Base do cálculo<select class="campo-editavel" id="desc-base-${i}">
      <option value="bruto" ${d.baseCalculo !== "apos_primeiro" && d.baseCalculo !== "saldo" ? "selected" : ""}>Bruto previsto</option>
      <option value="apos_primeiro" ${d.baseCalculo === "apos_primeiro" || d.baseCalculo === "saldo" ? "selected" : ""}>Saldo após o primeiro desconto</option></select></label>
    <label class="interruptor desconto-simplificado" data-desconto-simplificado="${i}" ${d.tipo === "irrf" ? "" : "hidden"}><span class="interruptor-texto">Desconto simplificado se for melhor</span><input type="checkbox" id="desc-simplificado-${i}" ${d.descontoSimplificado ? "checked" : ""}></label>
    <label class="interruptor desconto-ativo"><span class="interruptor-texto">Usar no líquido</span><input type="checkbox" id="desc-ativo-${i}" ${ativo ? "checked" : ""}></label>
    <div class="desconto-acoes">
      <span class="desconto-estado" data-desconto-estado="${i}" role="status">Salvo</span>
      <button class="botao botao-pequeno desconto-cancelar" type="button" id="desc-cancelar-${i}" data-cancelar-desconto="${i}" disabled>Cancelar</button>
      <button class="botao botao-pequeno principal desconto-salvar" type="button" id="desc-salvar-${i}" data-salvar-desconto="${i}" disabled>${d.tipo === "irrf" || Number.isFinite(d.percentual) || Number.isFinite(d.valorCentavos) ? "Atualizar" : "Salvar"}</button>
    </div>
  </article>`;
}
export function secaoDescontosFolha(descontos = []) {
  const lista = Array.isArray(descontos) ? descontos : [];
  return `<section class="descontos-folha" aria-labelledby="descontos-titulo">
    <div class="descontos-cabecalho"><div><h3 id="descontos-titulo">Descontos da folha</h3>
    <p class="suave">Edite e toque em Atualizar. Cancelar desfaz o que ainda não salvou. O líquido usa só os ativos.</p></div>
    <button class="botao botao-pequeno desconto-adicionar" type="button" id="desc-adicionar">+ Adicionar</button></div>
    <div class="descontos-lista" id="descontos-lista">${lista.map((d, i) => cartaoDescontoFolha(d, i)).join("") || `<p class="descontos-vazio">Nenhum desconto configurado.</p>`}</div>
  </section>`;
}
