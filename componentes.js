// Componentes e padrões únicos da interface (D67).
// Mudar um padrão aqui muda todas as telas que usam. Nenhuma tela
// monta à mão botão Mostrar mais, campo de busca, item clicável,
// data ou hora: usa estas funções. Fechar é um só, o flutuante
// centralizado do index.html; nenhum popup coloca Fechar próprio.

export const POR_PAGINA = 20; // histórico e auditoria, poucos por vez
export const ADMIN_POR_PAGINA = 10; // listas da Administração

// Versão exibida sem hora (D69): interna completa
// maior.menor.AAAAMMDD.HHMM.identificador fica registrada; tela
// mostra maior.menor.AAAAMMDD.identificador. Versão antiga sem
// identificador recebe a sequência do dia ao agrupar Novidades.
export function versaoExibida(versao, sequencia) {
  const texto = String(versao || "").trim();
  const completa = texto.match(/^(\d+)\.(\d+)\.(\d{8})\.(\d{4})\.(\d+)$/);
  if (completa) return `${completa[1]}.${completa[2]}.${completa[3]}.${completa[5]}`;
  const antiga = texto.match(/^(\d+)\.(\d+)\.(\d{8})\.(\d{4})$/);
  if (antiga && sequencia) return `${antiga[1]}.${antiga[2]}.${antiga[3]}.${sequencia}`;
  const agrupada = texto.match(/^(\d+)\.(\d+)(?:\s|\s+a\s+\d+\.\d+\s).*?(\d{2})\/(\d{2})\/(\d{4})$/);
  if (agrupada && sequencia) {
    const menor = texto.match(/a\s+\d+\.(\d+)\s/)?.[1] || agrupada[2];
    return `${agrupada[1]}.${menor}.${agrupada[5]}${agrupada[4]}${agrupada[3]}.${sequencia}`;
  }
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
export function mascararData(texto) {
  const n = String(texto || "").replace(/\D/g, "").slice(0, 8);
  if (n.length <= 2) return n;
  if (n.length <= 4) return `${n.slice(0, 2)}/${n.slice(2)}`;
  return `${n.slice(0, 2)}/${n.slice(2, 4)}/${n.slice(4)}`;
}
export function campoData(id) {
  return `<input type="text" id="${id}" inputmode="numeric" autocomplete="off"
    data-mascara="data" aria-describedby="${id}-ajuda"
    placeholder="dd/mm/aaaa" pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}" maxlength="10">
    <small class="suave" id="${id}-ajuda">Digite só os números. Exemplo: 09012027</small>`;
}
export function campoHora(id, valor) {
  return `<input type="text" id="${id}" inputmode="numeric" autocomplete="off"
    placeholder="hh:mm" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" maxlength="5" value="${esc(texto)}">`;
}
export function lerDataBr(texto) {
  const m = String(texto || "").trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return "";
  const [, d, mes, a] = m;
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
      <input type="search" id="${id}" placeholder="${esc(placeholder)}" value="${esc(texto)}"></label>`;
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
          <input type="text" id="${prefixo}-nome" autocomplete="given-name" maxlength="60" placeholder="Seu nome" value="${esc(nome)}" required>
        </label>
        <label class="campo">Sobrenome
          <input type="text" id="${prefixo}-sobrenome" autocomplete="family-name" maxlength="60" placeholder="Seu sobrenome" value="${esc(sobrenome)}" required>
        </label>
      </div>`;
}
