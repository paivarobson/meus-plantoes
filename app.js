// Meus Plantões — versão pública (PWA estático).
// Fluxo: entrar -> (convite) -> primeiro uso uma vez -> calendário.
// Sem configuração do Firebase, mostra a tela de configuração pendente
// e não inventa dado nenhum.

import { FIREBASE_CONFIG, firebaseConfigurado, driveConfigurado, WEB3FORMS_ACCESS_KEY, FORMSUBMIT_ALIAS, feedbackEmailConfigurado } from "./firebase-config.js";
import {
  AJUSTES_PADRAO, ajustesComPadrao, agendaEfetiva, rotuloTipoDia, diasDeTrabalho,
  movimentacoesQueContam, agruparHistoricoPorDia, buscarHistorico, HISTORICO_POR_PAGINA, simular, impedimentoMovimentacao, categoriaDoDia, previsaoDaJanela, previsaoLiquida,
  formatarReais, somarDias, horaNoQuadro, horaCompletaTurno, classeVisualDia, ehDiaDeTroca,
} from "./regras.js";
import { CAPITAIS, capitalPorUf, feriadoNaData, feriadosDoAno, validarFeriadoPersonalizado } from "./feriados.js";
import { gerarBackup, lerBackup, nomeArquivoBackup } from "./backup.js";
import { conectarDrive, driveConectado, enviarBackupDrive, contaDrive, desconectarDrive } from "./drive.js";
import {
  gerarIcs, conferirDemonstrativo, registrarEventoAuditoria,
  verificarAuditoria, sugerirDiasVizinhos, ancoraAuditoria,
  sanitizarAuditoria, diferencaAuditoria, buscarAuditoria,
  aplicarRetencaoAuditoria, RETENCAO_AUDITORIA, AUDITORIA_POR_PAGINA,
  FEEDBACK_IMAGEM, dimensoesFeedbackImagem, imagemFeedbackValida,
  FOTO_PERFIL, fotoPerfilValida, iniciaisDoNome, formatarInstanteFortaleza, presencaUsuario,
  sessaoLocalValida, decidirAberturaSemServidor, erroDeRede,
} from "./extras.js";
import { NOVIDADES, temNovidadeNaoVista, listarNovidades, paginarNovidades, versaoExibidaRegistrada, mesclarNovidades } from "./novidades.js";
import { POR_PAGINA, ADMIN_POR_PAGINA, esc, MESES, DIAS_SEMANA, fmtData, fmtDataCurta, diaSemana, tituloMes, mascararDiaMes, campoData, campoDiaMes, campoHora, lerDataBr, lerHoraBr, campoBusca, botaoMostrarMais, itemClicavel, separarNome, juntarNome, nomeCompletoValido, camposNomeSobrenome, secaoCadastroPlantao, descricaoCurtaTroca, botaoOutroDiaTroca, secaoDescontosFolha, cabecalhoFecharPopup, deveFecharPopupArrasto } from "./componentes.js";

const VERSAO = "1.45.20261230.1755.1";
// E-mail de destino do feedback: o e-mail do administrador, ligado à
// access key do Web3Forms em firebase-config.js.
const appEl = document.getElementById("app");
document.getElementById("versao-app").textContent = versaoExibidaRegistrada(VERSAO);
if (new URLSearchParams(location.search).has("atualizar"))
  history.replaceState(null, "", location.pathname + location.hash);

// Botão flutuante discreto: só aparece depois de rolar a página.
const btnVoltarTopo = document.getElementById("btn-voltar-topo");
function atualizarVoltarTopo() {
  btnVoltarTopo.hidden = window.scrollY <= 600;
}
window.addEventListener("scroll", atualizarVoltarTopo, { passive: true });
atualizarVoltarTopo();
btnVoltarTopo.addEventListener("click", () => {
  const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduzirMovimento ? "auto" : "smooth" });
});


// Último backup por usuário (D79): estado gravado no servidor pela
// rotina diária depois de conferir a cópia no Drive, em
// backups/{uid}. A pessoa lê só o dela; administrador lê todos.
function textoUltimoBackup(registro) {
  const quando = registro?.ultimoBackupEm;
  if (!quando) return "Ainda sem backup registrado.";
  return `Último backup: ${formatarInstanteFortaleza(quando)} (Fortaleza)`;
}
async function carregarUltimoBackup(uid) {
  try {
    const { fsMod, db } = estado.fb;
    const snap = await fsMod.getDoc(fsMod.doc(db, "backups", uid));
    return snap.exists() ? snap.data() : null;
  } catch { return null; }
}

// Presença e último acesso (D116): a própria conta grava
// ultimoAcessoEm no perfil ao abrir e a cada minuto com o
// aplicativo aberto e visível. Administração lê e classifica:
// online agora até 2 minutos, ativo recentemente até 15 minutos,
// depois último acesso com data e hora de Fortaleza.
async function registrarPresenca() {
  if (!estado.usuario || !estado.fb || !navigator.onLine || document.visibilityState === "hidden") return;
  try {
    const { fsMod, db } = estado.fb;
    const agora = new Date().toISOString();
    try {
      await fsMod.updateDoc(fsMod.doc(db, "profiles", estado.usuario.uid),
        { ultimoAcessoEm: agora, atualizadoEm: agora });
    } catch {
      // Regras ainda não republicadas recusam o campo novo: o
      // atualizadoEm já permitido carrega a presença até lá.
      await fsMod.updateDoc(fsMod.doc(db, "profiles", estado.usuario.uid),
        { atualizadoEm: agora });
    }
    if (estado.perfil) estado.perfil = { ...estado.perfil, ultimoAcessoEm: agora };
  } catch { /* presença não trava o uso; regras antigas recusam */ }
}
function iniciarPresenca() {
  if (estado.presencaTimer) clearInterval(estado.presencaTimer);
  registrarPresenca();
  estado.presencaTimer = setInterval(registrarPresenca, 60000);
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") registrarPresenca();
});
window.addEventListener("online", registrarPresenca);

// Sessão local offline (D117): depois de entrar aprovado com
// internet, o aparelho guarda perfil e dados locais. Sem rede, abre
// nessa sessão em vez de pedir login. Sair apaga a cópia. Mudança
// feita offline fica marcada pendente e sobe ao reconectar, sem ser
// sobrescrita pela leitura do servidor.
const CHAVE_SESSAO_LOCAL = "mp-sessao-local-v1";
function lerSessaoLocal(uidEsperado = "") {
  try {
    const sessao = JSON.parse(localStorage.getItem(CHAVE_SESSAO_LOCAL) || "null");
    return sessaoLocalValida(sessao, uidEsperado) ? sessao : null;
  } catch { return null; }
}
function guardarSessaoLocal(pendente = estado.pendenteSincronizarLocal) {
  if (estado.modoVerComo || !estado.usuario?.uid || !estado.dados) return false;
  if (!(estado.perfil?.status === "approved" || estado.ehAdmin)) return false;
  try {
    localStorage.setItem(CHAVE_SESSAO_LOCAL, JSON.stringify({
      usuario: { uid: estado.usuario.uid, email: estado.usuario.email || "",
        emailVerified: estado.usuario.emailVerified !== false },
      perfil: estado.perfil || null, ehAdmin: !!estado.ehAdmin,
      dados: estado.dados, ultimoBackup: estado.ultimoBackup || null,
      versaoDadosServidor: estado.versaoDadosServidor || "",
      baseAtualizadoEm: estado.baseAtualizadoEm || "",
      pendente: !!pendente, salvoEm: new Date().toISOString(),
    }));
    estado.pendenteSincronizarLocal = !!pendente;
    return true;
  } catch { return false; }
}
function limparSessaoLocal() {
  try { localStorage.removeItem(CHAVE_SESSAO_LOCAL); } catch { /* sem armazenamento */ }
  estado.sessaoLocalOffline = false;
  estado.pendenteSincronizarLocal = false;
}
function abrirSessaoLocal(sessao = lerSessaoLocal()) {
  if (!sessaoLocalValida(sessao)) return false;
  estado.usuario = { ...sessao.usuario };
  estado.perfil = sessao.perfil || null;
  estado.ehAdmin = !!sessao.ehAdmin;
  estado.dados = JSON.parse(JSON.stringify(sessao.dados));
  estado.ultimoBackup = sessao.ultimoBackup || null;
  estado.versaoDadosServidor = sessao.versaoDadosServidor || "";
  estado.baseAtualizadoEm = sessao.baseAtualizadoEm || "";
  estado.pendenteSincronizarLocal = !!sessao.pendente;
  estado.ultimoJson = JSON.stringify(estado.dados);
  estado.sessaoLocalOffline = true;
  estado.erroEntrar = "";
  if (estado.dados.primeiroUsoFeito) estado.tela = "principal";
  else if (estado.ehAdmin) { estado.aba = estado.fb ? "administracao" : "calendario"; estado.tela = "principal"; }
  else estado.tela = "primeiro-uso";
  render();
  aviso("Sem conexão. Abrindo com a sessão e os dados guardados neste aparelho.");
  return true;
}
function comLimite(promessa, ms) {
  return Promise.race([promessa,
    new Promise((_, rejeitar) => setTimeout(
      () => rejeitar(Object.assign(new Error("timeout"), { code: "unavailable" })), ms))]);
}
// Leitura da partida: cache do aparelho primeiro sem rede; com rede,
// espera curta pelo servidor e cai para o cache, sem travar nem
// jogar pessoa autenticada para a tela de entrar.
async function lerDocComCache(ref) {
  const { fsMod } = estado.fb;
  if (!navigator.onLine && fsMod.getDocFromCache) {
    try { return await fsMod.getDocFromCache(ref); } catch { /* segue para a tentativa normal */ }
  }
  try {
    return await comLimite(fsMod.getDoc(ref), 5000);
  } catch (e) {
    if (fsMod.getDocFromCache) {
      try { return await fsMod.getDocFromCache(ref); } catch { /* sem cache: erro original */ }
    }
    throw e;
  }
}

const estado = {
  tela: "carregando", // config | entrar | verificar-email | sem-convite | desativada | primeiro-uso | principal
  usuario: null,
  perfil: null, // profiles/{uid}: { email, nome, role, status }
  ehAdmin: false,
  dados: null, // { primeiroUsoFeito, originais, movimentacoes, ajustes }
  aba: "calendario", // calendario | valores | ajustes | administracao | agenda-usuario
  mes: mesDe(hoje()),
  refValores: hoje(),
  modoEntrar: "entrar", // entrar | criar
  abaCriar: "convite", // convite | espera
  passoPrimeiroUso: 1,
  erroEntrar: "", msgRecuperarSenha: "",
  esperaStatus: "", // "" | aguardando | aprovado | recusado
  erroConvite: "",
  ultimoCodigoGerado: null, // { email, codigo } para o administrador copiar
  sincronizando: false, ultimoBackup: null, ultimoBackupVerComo: null, presencaTimer: null,
  sessaoLocalOffline: false, pendenteSincronizarLocal: false,
  atualizadoAgoraEm: 0, // quando mudança de outro aparelho chegou
  versaoDadosServidor: "", // versão que gravou os dados no servidor
  versaoNovaDetectada: null,
  baseAtualizadoEm: "", // atualizadoEm do servidor quando carregou
  fb: null, // módulos e referências do Firebase
  ultimoJson: "",
  histMes: "", histTipo: "", buscaHistorico: "", limiteHistorico: POR_PAGINA, historicoAberto: false, buscaHistoricoAdmin: "", limiteHistoricoAdmin: POR_PAGINA, historicoAdminAberto: false,
  lancandoEscala: false,
  escalaSelecionados: new Set(),
  escalaTurno: "diurno",
  demonstrativo: {},
  resultadoAuditoria: "", buscaAuditoria: "", limiteAuditoria: POR_PAGINA,
  emailDigitado: "", nomeDigitado: "", sobrenomeDigitado: "", anoFeriados: null, buscaAdmin: "", abaAdmin: "contas", limiteAdmin: { contas: ADMIN_POR_PAGINA, espera: ADMIN_POR_PAGINA, convites: ADMIN_POR_PAGINA, feedback: ADMIN_POR_PAGINA }, calendarioPadraoAberto: false, editandoNome: false, menuPerfilAberto: false, perfilNovo: false, nomeCompletarDigitado: "", sobrenomeCompletarDigitado: "", agendaUsuario: null, modoVerComo: null, // { perfil, mes, dadosAdmin } simulação fiel completa sem persistência, inclusive Valores reais só neste modo do administrador
};

// ---------- utilidades ----------

function hoje() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
function mesDe(data) { return data.slice(0, 7); }
// esc, datas, horas, busca, Mostrar mais e item clicável: fonte
// única em componentes.js (D67). Mudar lá muda todas as telas.
function somarMes(mes, n) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
function novoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}
// Convite com código, como no protótipo aprovado: o administrador gera
// um código ligado ao e-mail da pessoa; ela digita o código ao criar a
// conta. As regras do Firestore só aceitam o código para aquele e-mail
// confirmado, uma única vez. O convite antigo só por e-mail (sem
// código) continua válido para quem já foi convidado assim.
function normalizarCodigo(texto) {
  return String(texto || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}
function formatarCodigo(codigo) {
  return normalizarCodigo(codigo).replace(/(.{4})(?=.)/g, "$1-");
}
function gerarCodigoConvite() {
  const alfabeto = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sem letras/números que confundem
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => alfabeto[b % alfabeto.length]).join("");
}
function guardarCodigoDigitado(codigo) {
  const limpo = normalizarCodigo(codigo);
  if (limpo) localStorage.setItem("mp-convite-codigo", limpo);
  else localStorage.removeItem("mp-convite-codigo");
  return limpo;
}
function codigoGuardado() {
  return normalizarCodigo(localStorage.getItem("mp-convite-codigo") || "");
}
function dadosAtivos() { return estado.dados; }
function ajustes() { return ajustesComPadrao(dadosAtivos()?.ajustes); }
function rotuloTurno(turno) {
  return horaCompletaTurno(turno, ajustes());
}

let avisoTimer = null;
function aviso(texto) {
  const el = document.getElementById("aviso");
  el.textContent = estado.modoVerComo && !/simula/i.test(texto)
    ? texto + " Simulação: nada foi salvo." : texto;
  el.hidden = false;
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => { el.hidden = true; }, 3600);
}

// Fechar popup único e componentizado (D82): todo popup usa a
// folha única com cabeçalho de componentes.js. Fecha no X do topo,
// tocando fora, arrastando para baixo pela alça, no voltar do
// aparelho e com Esc. Sem Fechar flutuante e sem botão próprio
// dentro de cada popup.
document.getElementById("popup-cabecalho").innerHTML = cabecalhoFecharPopup();
let focoAntesFolha = null;
let popupHistoricoAberto = false;
let ignorarProximoPopstate = false;
function abrirFolha(html) {
  const fundo = document.getElementById("folha");
  const folha = fundo.querySelector(".folha");
  if (fundo.hidden) {
    focoAntesFolha = document.activeElement;
    // Voltar do aparelho fecha o popup em vez de sair do aplicativo.
    try {
      history.pushState({ meusPlantoesPopup: true }, "", location.href);
      popupHistoricoAberto = true;
    } catch { popupHistoricoAberto = false; }
  }
  document.getElementById("folha-conteudo").innerHTML = html;
  fundo.hidden = false;
  folha.style.transform = "";
  folha.scrollTop = 0;
  // Sem foco automático em campo: no celular, focar select abre o
  // combo sozinho e focar input abre o teclado. Foco só ao tocar.
  folha.focus?.({ preventScroll: true });
}
function fecharFolha({ doVoltar = false } = {}) {
  const fundo = document.getElementById("folha");
  if (fundo.hidden) return;
  fundo.hidden = true;
  document.getElementById("folha-conteudo").innerHTML = "";
  fundo.querySelector(".folha").style.transform = "";
  focoAntesFolha?.focus?.(); focoAntesFolha = null;
  if (!doVoltar && popupHistoricoAberto) {
    // Consome a entrada criada ao abrir, sem sair do aplicativo.
    ignorarProximoPopstate = true;
    popupHistoricoAberto = false;
    history.back();
  } else if (doVoltar) popupHistoricoAberto = false;
}
window.addEventListener("popstate", () => {
  if (ignorarProximoPopstate) { ignorarProximoPopstate = false; return; }
  if (!document.getElementById("folha").hidden) fecharFolha({ doVoltar: true });
});
document.addEventListener("keydown", (e) => {
  const folha = document.getElementById("folha");
  if (folha.hidden) return;
  if (e.key === "Escape") { e.preventDefault(); fecharFolha(); return; }
  if (e.key !== "Tab") return;
  const itens = [...folha.querySelectorAll("button,input,select,textarea,a[href],[tabindex]:not([tabindex='-1'])")]
    .filter((x) => !x.disabled && !x.hidden && x.offsetParent !== null);
  if (!itens.length) return;
  const primeiro = itens[0], ultimo = itens[itens.length - 1];
  if (e.shiftKey && (document.activeElement === primeiro || document.activeElement === folha.querySelector(".folha"))) {
    e.preventDefault(); ultimo.focus();
  } else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
});
document.getElementById("btn-fechar-popup").addEventListener("click", () => fecharFolha());
document.getElementById("folha").addEventListener("click", (e) => {
  if (e.target.id === "folha") fecharFolha(); // tocar fora fecha
});
// Arrastar para baixo pela alça/cabeçalho fecha; arrasto curto volta.
{
  const topo = document.querySelector("[data-popup-arrasto]");
  const folha = document.querySelector(".folha");
  let arrasto = null;
  topo.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button") || (e.pointerType === "mouse" && e.button !== 0)) return;
    arrasto = { id: e.pointerId, y: e.clientY, inicio: performance.now(), deslocamento: 0 };
    topo.setPointerCapture?.(e.pointerId);
    folha.style.transition = "none";
  });
  topo.addEventListener("pointermove", (e) => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    arrasto.deslocamento = Math.max(0, e.clientY - arrasto.y);
    folha.style.transform = `translateY(${arrasto.deslocamento}px)`;
  });
  const terminarArrasto = (e) => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    const { deslocamento, inicio } = arrasto;
    arrasto = null;
    folha.style.transition = "";
    if (deveFecharPopupArrasto({ deslocamento, duracaoMs: performance.now() - inicio })) fecharFolha();
    else folha.style.transform = "";
  };
  topo.addEventListener("pointerup", terminarArrasto);
  topo.addEventListener("pointercancel", terminarArrasto);
}


// Perfil no topo (D83): sem setinha; tocar na foto ou nas iniciais
// abre o menu; cabeçalho com nome e e-mail abre a Conta, e abaixo
// ficam Valores, Ajustes, Novidades, Feedback e Sair, sem opção Conta repetida.
// Foto ampliada fica dentro da Conta, tocando no redondo de lá.
function avatarHtml(nome, foto, classe = "") {
  return fotoPerfilValida(foto) && foto
    ? `<img class="avatar avatar-foto ${classe}" src="${foto}" alt="">`
    : `<span class="avatar ${classe}" aria-hidden="true">${esc(iniciaisDoNome(nome))}</span>`;
}
function abrirFotoAmpliada(nome) {
  const fotoAtual = estado.modoVerComo ? estado.modoVerComo.perfil?.foto : estado.perfil?.foto;
  abrirFolha(`<h2 id="folha-titulo">${esc(nome)}</h2>
    <div class="foto-ampliada">${avatarHtml(nome, fotoAtual, "avatar-ampliado")}</div>
    ${estado.modoVerComo ? `<p class="suave">Simulação: adicionar ou trocar aqui muda só a cópia, nada é salvo.</p>` : ""}
      <button class="botao principal" id="btn-foto-ampliada-editar" type="button">${fotoAtual ? "Trocar foto" : "Adicionar foto"}</button>
      <input type="file" id="campo-foto-ampliada" accept="image/jpeg,image/png,image/webp" hidden>`);
  const campo = document.getElementById("campo-foto-ampliada");
  document.getElementById("btn-foto-ampliada-editar").addEventListener("click", () => campo.click());
  campo.addEventListener("change", () => processarFotoPerfil(campo, () => abrirFotoAmpliada(nome)));
}
function atualizarPerfilTopo() {
  const alvo = document.getElementById("perfil-topo");
  if (!alvo) return;
  const mostrar = estado.tela === "principal" && estado.usuario && estado.perfil;
  alvo.hidden = !mostrar;
  if (!mostrar) { estado.menuPerfilAberto = false; alvo.innerHTML = ""; return; }
  const nome = nomeDaConta() || "Pessoa usuária";
  const fotoTopo = estado.modoVerComo ? estado.modoVerComo.perfil?.foto : estado.perfil?.foto;
  const emailTopo = estado.modoVerComo ? estado.modoVerComo.perfil?.email : estado.usuario?.email;
  alvo.innerHTML = `
    <div class="perfil-topo-acoes">
      <button class="perfil-topo-botao" id="btn-foto-perfil-topo" type="button"
        aria-haspopup="menu" aria-expanded="${estado.menuPerfilAberto}" aria-label="Abrir opções da conta de ${esc(nome)}" title="Opções da conta">
        ${avatarHtml(nome, fotoTopo, "avatar-topo")}
      </button>
    </div>
    <div class="menu-perfil" id="menu-perfil" role="menu" ${estado.menuPerfilAberto ? "" : "hidden"}>
      <button class="menu-perfil-cabecalho" type="button" role="menuitem" data-perfil-opcao="conta" aria-label="Abrir Conta de ${esc(nome)}" title="Abrir Conta">
        <span class="perfil-cabecalho-foto">${avatarHtml(nome, fotoTopo)}</span>
        <span class="menu-perfil-identidade"><b>${esc(nome)}</b><small title="${esc(emailTopo || "")}">${esc(emailTopo || "")}</small></span>
        <span class="item-seta" aria-hidden="true">›</span>
      </button>
      <button type="button" role="menuitem" data-perfil-opcao="valores">Valores</button>
      <button type="button" role="menuitem" data-perfil-opcao="ajustes">Ajustes</button>
      <button type="button" role="menuitem" data-perfil-opcao="novidades">Novidades</button>
      <button type="button" role="menuitem" data-perfil-opcao="feedback">Feedback</button>
      <button type="button" role="menuitem" data-perfil-opcao="sair">Sair</button>
    </div>`;
  document.getElementById("btn-foto-perfil-topo").addEventListener("click", (e) => {
    e.stopPropagation();
    estado.menuPerfilAberto = !estado.menuPerfilAberto;
    atualizarPerfilTopo();
  });
  alvo.querySelectorAll("[data-perfil-opcao]").forEach((b) => b.addEventListener("click", () => {
    const opcao = b.dataset.perfilOpcao;
    estado.menuPerfilAberto = false;
    if (opcao === "novidades") { atualizarPerfilTopo(); abrirNovidades(); return; }
    if (opcao === "feedback") { atualizarPerfilTopo(); abrirFeedback(); return; }
    if (opcao === "sair") { atualizarPerfilTopo(); sair(); return; }
    estado.tela = "principal"; estado.aba = opcao; render(); window.scrollTo({ top: 0 });
  }));
}
document.addEventListener("click", (e) => {
  if (estado.menuPerfilAberto && !e.target.closest("#perfil-topo")) {
    estado.menuPerfilAberto = false; atualizarPerfilTopo();
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && estado.menuPerfilAberto) {
    estado.menuPerfilAberto = false; atualizarPerfilTopo();
    document.getElementById("btn-foto-perfil-topo")?.focus();
  }
});
async function comprimirFotoPerfil(arquivo) {
  if (!FOTO_PERFIL.tiposAceitos.includes(arquivo.type))
    throw new Error("Escolha uma imagem JPG, PNG ou WebP.");
  if (arquivo.size > FOTO_PERFIL.originalMaxBytes)
    throw new Error("A imagem passa de 10 MB. Escolha uma menor.");
  const bitmap = await createImageBitmap(arquivo);
  try {
    const ladoOrigem = Math.min(bitmap.width, bitmap.height);
    const x = Math.round((bitmap.width - ladoOrigem) / 2);
    const y = Math.round((bitmap.height - ladoOrigem) / 2);
    for (const lado of [FOTO_PERFIL.ladoMax, 224, 192, 160, 128]) {
      const canvas = document.createElement("canvas");
      canvas.width = lado; canvas.height = lado;
      canvas.getContext("2d").drawImage(bitmap, x, y, ladoOrigem, ladoOrigem, 0, 0, lado, lado);
      for (const qualidade of [0.82, 0.72, 0.62, 0.52, 0.42]) {
        const dados = canvas.toDataURL("image/jpeg", qualidade);
        const tamanho = Math.ceil((dados.length - "data:image/jpeg;base64,".length) * 3 / 4);
        if (tamanho <= FOTO_PERFIL.comprimidaMaxBytes && fotoPerfilValida(dados)) return dados;
      }
    }
    throw new Error("Não foi possível comprimir essa foto. Escolha outra.");
  } finally { bitmap.close?.(); }
}
async function salvarFotoPerfil(foto) {
  if (!fotoPerfilValida(foto)) throw new Error("Foto inválida.");
  if (estado.modoVerComo) {
    estado.modoVerComo.perfil = { ...estado.modoVerComo.perfil, foto };
    auditar(foto ? "foto-perfil" : "remover-foto-perfil",
      foto ? "Foto de perfil atualizada" : "Foto de perfil removida",
      { antes: null, depois: foto ? "com foto" : "sem foto", origem: "conta" });
    salvar(); return;
  }
  const antes = estado.perfil?.foto ? "com foto" : "sem foto";
  const { fsMod, db } = estado.fb;
  await fsMod.updateDoc(fsMod.doc(db, "profiles", estado.usuario.uid),
    { foto, atualizadoEm: new Date().toISOString() });
  estado.perfil = { ...estado.perfil, foto };
  auditar(foto ? "foto-perfil" : "remover-foto-perfil",
    foto ? "Foto de perfil atualizada" : "Foto de perfil removida",
    { antes, depois: foto ? "com foto" : "sem foto", origem: "conta" });
  salvar();
}
async function processarFotoPerfil(campo, aoTerminar = null) {
  const arquivo = campo.files?.[0];
  if (!arquivo) return;
  try {
    const foto = await comprimirFotoPerfil(arquivo);
    await salvarFotoPerfil(foto);
    render(); atualizarPerfilTopo();
    aviso(estado.modoVerComo ? "Foto simulada: nada foi salvo." : "Foto de perfil salva.");
    aoTerminar?.();
  } catch (e) { aviso(e.message || mensagemErro(e)); }
  finally { campo.value = ""; }
}

// Feedback com texto e, se a pessoa quiser, uma imagem. Nome e
// e-mail vêm da conta. A imagem é comprimida no aparelho (maior
// lado até 1280 px, JPEG até 350 KB, original até 10 MB), tem
// prévia antes de enviar e fica guardada com o feedback, que só o
// administrador lê pelas regras do Firestore. A imagem não vai no
// e-mail: o e-mail avisa que há imagem na Administração.
let imagemFeedback = null; // { dados, nome, tamanho, largura, altura }
function formatarTamanho(bytes) {
  return bytes < 1024 ? bytes + " B"
    : bytes < 1024 * 1024 ? Math.round(bytes / 1024) + " KB"
    : (bytes / (1024 * 1024)).toFixed(1).replace(".", ",") + " MB";
}
async function comprimirImagemFeedback(arquivo) {
  if (!FEEDBACK_IMAGEM.tiposAceitos.includes(arquivo.type))
    throw new Error("Escolha uma imagem JPG, PNG ou WebP.");
  if (arquivo.size > FEEDBACK_IMAGEM.originalMaxBytes)
    throw new Error("A imagem passa de 10 MB. Escolha uma menor.");
  const bitmap = await createImageBitmap(arquivo);
  try {
    let { largura, altura } = dimensoesFeedbackImagem(bitmap.width, bitmap.height);
    for (let tentativa = 0; tentativa < 8; tentativa++) {
      const canvas = document.createElement("canvas");
      canvas.width = largura; canvas.height = altura;
      canvas.getContext("2d").drawImage(bitmap, 0, 0, largura, altura);
      for (const qualidade of [0.82, 0.72, 0.62, 0.52, 0.42]) {
        const dados = canvas.toDataURL("image/jpeg", qualidade);
        const tamanho = Math.ceil((dados.length - "data:image/jpeg;base64,".length) * 3 / 4);
        if (tamanho <= FEEDBACK_IMAGEM.comprimidaMaxBytes && imagemFeedbackValida(dados))
          return { dados, nome: arquivo.name || "imagem.jpg", tamanho, largura, altura };
      }
      largura = Math.max(1, Math.round(largura * 0.8));
      altura = Math.max(1, Math.round(altura * 0.8));
    }
    throw new Error("Não foi possível deixar a imagem até 350 KB. Escolha outra.");
  } finally { bitmap.close?.(); }
}
function abrirFeedback() {
  if (!estado.usuario) { aviso("Entre para enviar feedback."); return; }
  imagemFeedback = null;
  abrirFolha(`
    <h2 id="folha-titulo">Feedback</h2>
    <label class="campo">Sua sugestão de melhoria
      <textarea id="feedback-texto" rows="5" maxlength="2000" placeholder="Escreva aqui"></textarea><small id="feedback-contador">0 de 2000</small>
    </label>
    <label class="campo">Imagem (opcional)
      <input type="file" id="feedback-imagem" accept="image/jpeg,image/png,image/webp">
      <small class="suave">Uma imagem de até 10 MB. Ela é comprimida no aparelho e só o administrador vê.</small>
    </label>
    <div id="feedback-previa" hidden>
      <img id="feedback-previa-img" alt="Prévia da imagem anexada">
      <p class="suave" id="feedback-previa-info"></p>
      <button class="link-botao" id="feedback-imagem-remover" type="button">Remover imagem</button>
    </div>
    <p class="erro" id="feedback-erro" hidden></p>
    <button class="botao principal" id="feedback-enviar" type="button">Enviar</button>`);
  const campoFeedback = document.getElementById("feedback-texto");
  campoFeedback.addEventListener("input", () => { document.getElementById("feedback-contador").textContent = `${campoFeedback.value.length} de 2000`; });
  const erro = document.getElementById("feedback-erro");
  const campoImagem = document.getElementById("feedback-imagem");
  campoImagem.addEventListener("change", async () => {
    const arquivo = campoImagem.files?.[0];
    imagemFeedback = null;
    document.getElementById("feedback-previa").hidden = true;
    if (!arquivo) return;
    erro.hidden = true;
    try {
      imagemFeedback = await comprimirImagemFeedback(arquivo);
      document.getElementById("feedback-previa-img").src = imagemFeedback.dados;
      document.getElementById("feedback-previa-info").textContent =
        `${imagemFeedback.nome} · ${imagemFeedback.largura}×${imagemFeedback.altura} · ${formatarTamanho(imagemFeedback.tamanho)} depois de comprimir`;
      document.getElementById("feedback-previa").hidden = false;
    } catch (e) {
      campoImagem.value = "";
      erro.textContent = e.message || "Não foi possível ler essa imagem.";
      erro.hidden = false;
    }
  });
  document.getElementById("feedback-imagem-remover").addEventListener("click", () => {
    imagemFeedback = null;
    campoImagem.value = "";
    document.getElementById("feedback-previa").hidden = true;
    document.getElementById("feedback-previa-img").removeAttribute("src");
  });
  document.getElementById("feedback-enviar").addEventListener("click", enviarFeedback);
}
async function enviarFeedback() {
  const texto = document.getElementById("feedback-texto").value.trim();
  const erro = document.getElementById("feedback-erro");
  if (!texto) { erro.textContent = "Escreva sua sugestão."; erro.hidden = false; return; }
  if (estado.modoVerComo) {
    fecharFolha(); imagemFeedback = null;
    aviso("Feedback simulado: nada foi enviado.");
    return;
  }
  const botao = document.getElementById("feedback-enviar");
  botao.disabled = true; botao.textContent = "Enviando…";
  const nome = ajustes().nome || estado.perfil?.nome || "Pessoa usuária";
  const email = estado.usuario.email || "";
  const imagem = imagemFeedback;
  let guardado = false, enviado = false;
  try {
    const { fsMod, db } = estado.fb;
    await fsMod.addDoc(fsMod.collection(db, "feedback"), {
      uid: estado.usuario.uid, nome, email, texto,
      versao: VERSAO, criadoEm: new Date().toISOString(), status: "novo",
      ...(imagem ? {
        imagem: imagem.dados,
        imagemNome: String(imagem.nome).slice(0, 120),
        imagemTamanho: imagem.tamanho,
        imagemLargura: imagem.largura,
        imagemAltura: imagem.altura,
      } : {}),
    });
    guardado = true;
  } catch { /* com imagem, sem guardar não há sucesso: ela só existe aqui */ }
  if (imagem && !guardado) {
    botao.disabled = false; botao.textContent = "Enviar";
    erro.textContent = "Não foi possível guardar a imagem. Tente de novo ou remova a imagem.";
    erro.hidden = false;
    return;
  }
  // Padrão já decidido no Painel do fim de semana: Web3Forms
  // primeiro; FormSubmit só se o principal falhar, nunca os dois
  // juntos, com a contingência marcada no assunto e no corpo.
  // A imagem não vai no e-mail, só o aviso de que ela existe.
  const textoEmail = imagem
    ? texto + "\n\n[Imagem anexada: veja na Administração, em Feedback.]"
    : texto;
  async function enviarEmail(url, corpo) {
    const r = await fetch(url, {
      method: "POST", signal: AbortSignal.timeout(12000),
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(corpo),
    });
    const dados = await r.json().catch(() => ({}));
    return r.ok && (dados.success === true || dados.success === "true");
  }
  if (feedbackEmailConfigurado()) {
    try {
      enviado = await enviarEmail("https://api.web3forms.com/submit", {
        access_key: WEB3FORMS_ACCESS_KEY,
        name: nome, email, message: textoEmail,
        subject: `Feedback Meus Plantões · ${nome}`,
        from_name: "Meus Plantões",
      });
    } catch { enviado = false; }
    if (!enviado) {
      try {
        enviado = await enviarEmail(`https://formsubmit.co/ajax/${FORMSUBMIT_ALIAS}`, {
          nome, email, mensagem: textoEmail,
          _subject: `Feedback Meus Plantões (contingência) · ${nome}`,
          _template: "table", _captcha: "false",
          contingencia: "Web3Forms falhou, enviado pelo FormSubmit",
        });
      } catch { enviado = false; }
    }
  }
  if (guardado || enviado) {
    imagemFeedback = null;
    fecharFolha();
    aviso(guardado && enviado ? "Feedback enviado e guardado. Obrigado!"
      : enviado ? "Feedback enviado por e-mail. Obrigado!"
      : "Feedback guardado na administração. O e-mail não saiu.");
  } else {
    botao.disabled = false; botao.textContent = "Enviar";
    erro.textContent = "Não foi possível enviar. Tente de novo.";
    erro.hidden = false;
  }
}
document.getElementById("btn-feedback").addEventListener("click", abrirFeedback);

// Novidades por versão: pontinho no rodapé quando a versão atual
// ainda não foi vista neste aparelho; abrir marca como vista.
function atualizarMarcaNovidades() {
  const marca = document.getElementById("novidades-marca");
  if (marca) marca.hidden = !temNovidadeNaoVista(VERSAO, localStorage.getItem("novidades-vista"));
}
// Novidades por perfil (D78): item comum vem do arquivo público;
// item de administrador só vem do servidor (app/novidadesAdmin,
// regra só para quem administra) e nunca entra no código público.
// No modo Ver como usuário, mostra como a pessoa vê: sem item de
// administrador.
async function novidadesDoPerfil() {
  if (!estado.ehAdmin || estado.modoVerComo || !estado.fb) return NOVIDADES;
  try {
    const { fsMod, db } = estado.fb;
    const snap = await fsMod.getDoc(fsMod.doc(db, "app", "novidadesAdmin"));
    const itens = snap.exists() ? JSON.parse(snap.data().itensJson || "[]") : [];
    return mesclarNovidades(NOVIDADES, itens);
  } catch { return NOVIDADES; }
}
async function abrirNovidades() {
  const novidades = await novidadesDoPerfil();
  // Paginação (D103/D110): lista direta de versões, sem agrupar
  // por data, 20 por vez; Mostrar mais revela a próxima leva
  // mantendo a posição da folha.
  let limiteNovidades = POR_PAGINA;
  const htmlNovidades = () => {
    const pagina = paginarNovidades(novidades, limiteNovidades);
    return `
    <h2 id="folha-titulo">Novidades</h2>
    ${pagina.versoes.map((v) => `<div class="novidade-versao"><h4>Versão ${esc(v.exibida)} <span class="novidade-data">${esc(v.data)}</span></h4>
      ${v.melhorias.length ? `<h5>Melhorias</h5><ul>${v.melhorias.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}
      ${v.correcoes.length ? `<h5>Correções</h5><ul>${v.correcoes.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}
    </div>`).join("")}
    ${botaoMostrarMais({ id: "btn-mais-novidades", mostrar: pagina.temMais })}
    <button class="voltar-topo-novidades" id="btn-voltar-topo-novidades" type="button" aria-label="Voltar ao topo das Novidades" title="Voltar ao topo" hidden>↑</button>`;
  };
  const ligarNovidades = () => {
    const folhaNovidades = document.querySelector(".folha");
    document.getElementById("btn-voltar-topo-novidades").addEventListener("click", () => {
      const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      folhaNovidades.scrollTo({ top: 0, behavior: reduzirMovimento ? "auto" : "smooth" });
    });
    document.getElementById("btn-mais-novidades")?.addEventListener("click", () => {
      const rolagem = folhaNovidades.scrollTop;
      limiteNovidades += POR_PAGINA;
      document.getElementById("folha-conteudo").innerHTML = htmlNovidades();
      ligarNovidades();
      folhaNovidades.scrollTop = rolagem;
      document.getElementById("btn-mais-novidades")?.focus({ preventScroll: true });
    });
  };
  abrirFolha(htmlNovidades());
  ligarNovidades();
  document.querySelector(".folha").scrollTop = 0;
  localStorage.setItem("novidades-vista", VERSAO);
  atualizarMarcaNovidades();
}
document.getElementById("btn-novidades").addEventListener("click", abrirNovidades);
// Botão voltar ao topo dentro de Novidades: a rolagem é da folha,
// não da página, então escuta a folha e só aparece depois de rolar.
document.querySelector(".folha").addEventListener("scroll", (e) => {
  const botao = document.getElementById("btn-voltar-topo-novidades");
  if (botao) botao.hidden = e.currentTarget.scrollTop <= 600;
}, { passive: true });
atualizarMarcaNovidades();


// ---------- Firebase ----------

async function iniciarFirebase() {
  const base = "https://www.gstatic.com/firebasejs/11.6.0";
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`${base}/firebase-app.js`),
    import(`${base}/firebase-auth.js`),
    import(`${base}/firebase-firestore.js`),
  ]);
  const app = appMod.initializeApp(FIREBASE_CONFIG);
  const auth = authMod.getAuth(app);
  // Sessão guardada no aparelho, explícito: fechar e reabrir, mesmo
  // offline, mantém a pessoa dentro (D117).
  try {
    if (authMod.setPersistence && authMod.browserLocalPersistence)
      await authMod.setPersistence(auth, authMod.browserLocalPersistence);
  } catch { /* persistência padrão do navegador continua valendo */ }
  let db;
  try {
    // Cache offline persistente: abre e registra sem internet,
    // sincroniza quando a conexão volta.
    db = fsMod.initializeFirestore(app, {
      localCache: fsMod.persistentLocalCache({
        tabManager: fsMod.persistentMultipleTabManager(),
      }),
    });
  } catch {
    db = fsMod.getFirestore(app);
  }
  estado.fb = { authMod, fsMod, auth, db };
  escutarVersaoPublicada();
  authMod.onAuthStateChanged(auth, (usuario) => {
    if (!usuario) {
      // Sem usuário restaurado e sem rede: sessão local aprovada abre
      // os dados do aparelho em vez de pedir login (D117). Com rede,
      // ausência de usuário é saída de verdade e limpa a cópia.
      const sessao = lerSessaoLocal();
      if (decidirAberturaSemServidor({ sessao, online: navigator.onLine }) === "local") {
        abrirSessaoLocal(sessao);
        return;
      }
      limparSessaoLocal();
      estado.usuario = null;
      estado.dados = null;
      estado.tela = "entrar";
      render();
    } else {
      estado.usuario = usuario;
      entrarNaConta().catch((e) => {
        // Falha de rede na partida nunca desloga quem já entrou:
        // abre a sessão local do mesmo usuário, se houver.
        const sessao = lerSessaoLocal(usuario.uid);
        if (decidirAberturaSemServidor(
          { sessao, uidEsperado: usuario.uid, online: navigator.onLine, erro: e }) === "local") {
          estado.usuario = usuario;
          abrirSessaoLocal(sessao);
          estado.usuario = usuario;
          return;
        }
        estado.erroEntrar = mensagemErro(e);
        estado.tela = "entrar";
        render();
      });
    }
  });
}

function mensagemErro(e) {
  const codigo = e?.code || "";
  const mapa = {
    "auth/invalid-credential": "E-mail ou senha não conferem.",
    "auth/invalid-email": "E-mail inválido.",
    "auth/email-already-in-use": "Este e-mail já tem conta. Use Entrar.",
    "auth/weak-password": "Senha fraca: use pelo menos 6 caracteres.",
    "auth/popup-closed-by-user": "Entrada com Google cancelada.",
    "auth/network-request-failed": "Sem conexão. Tente de novo quando a internet voltar.",
    "permission-denied": "Sem permissão para esta conta.",
  };
  return mapa[codigo] || e?.message || "Algo não deu certo. Tente de novo.";
}

// Nome do cadastro: só vale o que a pessoa digitou e confirmou.
// Nome vindo do Google (displayName) nunca é gravado sozinho, sem
// confirmação dela. O nome digitado ao criar a conta fica guardado
// neste aparelho até o perfil nascer (confirmação de e-mail no meio).
function guardarNomeCadastro(nome, email) {
  try {
    localStorage.setItem("mp-nome-cadastro",
      JSON.stringify({ nome: String(nome || "").trim().slice(0, 120),
        email: String(email || "").trim().toLowerCase() }));
  } catch { /* aparelho sem armazenamento: completar nome pede de novo */ }
}
function nomeCadastroGuardado(email) {
  try {
    const g = JSON.parse(localStorage.getItem("mp-nome-cadastro") || "null");
    if (!g?.nome) return "";
    // Guardado para outro e-mail não se aplica a esta conta.
    if (g.email && email && g.email !== String(email).toLowerCase()) return "";
    return g.nome;
  } catch { return ""; }
}
function nomeDaConta() {
  if (estado.modoVerComo)
    return String(estado.modoVerComo.perfil?.nome || estado.dados?.ajustes?.nome || "").trim();
  return String(estado.perfil?.nome || estado.dados?.ajustes?.nome || "").trim();
}
function lerNomeSobrenome(prefixo) {
  return juntarNome(document.getElementById(`${prefixo}-nome`)?.value,
    document.getElementById(`${prefixo}-sobrenome`)?.value);
}
function sincronizarNomeSobrenome(prefixo, aoDigitar) {
  for (const parte of ["nome", "sobrenome"]) {
    const campo = document.getElementById(`${prefixo}-${parte}`);
    if (campo) campo.addEventListener("input", () => aoDigitar(parte, campo.value));
  }
}
// Salva nome confirmado pela pessoa no perfil e nos ajustes.
async function salvarNomeConfirmado(nome) {
  const limpo = String(nome || "").trim().slice(0, 120);
  if (!nomeCompletoValido(limpo)) throw new Error("Escreva nome e sobrenome.");
  if (estado.modoVerComo) {
    estado.modoVerComo.perfil = { ...estado.modoVerComo.perfil, nome: limpo };
    if (estado.dados) {
      estado.dados.ajustes = { ...estado.dados.ajustes, nome: limpo };
      salvar();
    }
    return limpo;
  }
  const { fsMod, db } = estado.fb;
  await fsMod.updateDoc(fsMod.doc(db, "profiles", estado.usuario.uid),
    { nome: limpo, atualizadoEm: new Date().toISOString() });
  estado.perfil = { ...estado.perfil, nome: limpo };
  localStorage.removeItem("mp-nome-cadastro");
  localStorage.removeItem("mp-espera-nome");
  if (estado.dados) {
    estado.dados.ajustes = { ...estado.dados.ajustes, nome: limpo };
    salvar();
  }
  return limpo;
}

// Resgata o código de convite: aprova o cadastro e marca o código como
// usado, na mesma gravação. As regras conferem código + e-mail
// confirmado + uso único; código de outra pessoa não passa.
async function resgatarCodigoConvite(codigoBruto) {
  const codigo = normalizarCodigo(codigoBruto);
  if (!codigo) throw new Error("Escreva o código do convite.");
  if (codigo.length !== 10) {
    throw new Error("Código incompleto: são 10 letras e números, no formato XXXX-XXXX-XX.");
  }
  const { fsMod, db } = estado.fb;
  // E-mail confirmado em outra aba/aparelho: recarrega e renova o token,
  // senão as regras enxergam email_verified=false e recusam o resgate.
  await estado.usuario.reload();
  estado.usuario = estado.fb.auth.currentUser;
  const usuario = estado.usuario;
  if (!usuario.emailVerified) {
    throw new Error("Confirme seu e-mail pelo link enviado e tente o código de novo.");
  }
  await usuario.getIdToken(true);
  const email = (usuario.email || "").toLowerCase();
  const conviteRef = fsMod.doc(db, "inviteCodes", codigo);
  const perfilRef = fsMod.doc(db, "profiles", usuario.uid);
  // Leitura do servidor, sem cache: código recém-gerado ou já usado
  // precisa refletir o estado real, não o guardado no aparelho.
  const lerServidor = fsMod.getDocFromServer
    ? (ref) => fsMod.getDocFromServer(ref)
    : (ref) => fsMod.getDoc(ref);
  let convite = null;
  try {
    convite = await lerServidor(conviteRef);
  } catch {
    convite = null; // regra negou: código não é deste e-mail
  }
  if (!convite || !convite.exists() || convite.data().email !== email) {
    throw new Error(
      `Código não confere para ${email}. Confira se o código foi gerado para este e-mail e se digitou igual ao recebido.`);
  }
  if (convite.data().status !== "ativo") {
    throw new Error("Este código já foi usado. Peça um código novo.");
  }
  // A gravação em lote atualiza o perfil: ele precisa existir no servidor.
  const agora = new Date().toISOString();
  let perfilSnap = null;
  try { perfilSnap = await lerServidor(perfilRef); } catch { perfilSnap = null; }
  if (!perfilSnap || !perfilSnap.exists()) {
    await fsMod.setDoc(perfilRef, {
      email, nome: nomeCadastroGuardado(email), role: "usuaria",
      status: "pending", criadoEm: agora, atualizadoEm: agora, ultimoAcessoEm: agora,
    });
    estado.perfilNovo = true;
  } else if (perfilSnap.data().status === "approved") {
    localStorage.removeItem("mp-convite-codigo");
    estado.perfil = perfilSnap.data();
    return;
  } else if (perfilSnap.data().status === "disabled") {
    throw new Error("Conta desativada. Fale com quem administra o aplicativo.");
  }
  const lote = fsMod.writeBatch(db);
  lote.update(perfilRef,
    { status: "approved", conviteCodigo: codigo, atualizadoEm: agora });
  lote.update(conviteRef,
    { status: "usado", usadoPor: usuario.uid, usadoEm: agora });
  try {
    await lote.commit();
  } catch (e) {
    if (e?.code === "permission-denied") {
      throw new Error(
        `O servidor recusou o código para ${email}. Confira se entrou com o mesmo e-mail do convite e se o e-mail está confirmado.`);
    }
    throw new Error(mensagemErro(e));
  }
  localStorage.removeItem("mp-convite-codigo");
  estado.perfil = { ...estado.perfil, status: "approved", conviteCodigo: codigo };
}

async function tentarCodigoGuardado() {
  try {
    await resgatarCodigoConvite(codigoGuardado());
    estado.erroConvite = "";
    return true;
  } catch (e) {
    estado.erroConvite = e.message;
    return false;
  }
}

// O link de confirmação volta para o próprio aplicativo ao continuar,
// em vez de deixar a pessoa numa página solta do Firebase.
async function enviarLinkVerificacao(usuario) {
  const { authMod } = estado.fb;
  await authMod.sendEmailVerification(usuario, {
    url: `${location.origin}${location.pathname}`,
    handleCodeInApp: false,
  });
}

async function entrarNaConta() {
  const { fsMod, db } = estado.fb;
  const usuario = estado.usuario;
  if (!usuario.emailVerified) {
    estado.tela = "verificar-email";
    render();
    return;
  }
  // Depois de confirmar o e-mail, o token antigo ainda diz
  // email_verified=false e o Firestore recusa tudo em silêncio.
  // Renovar o token antes de qualquer leitura/gravação.
  // Renovar token exige rede. Falha aqui não desloga: segue com a
  // sessão guardada e o cache do aparelho; leitura do servidor
  // confere de verdade quando houver conexão (D117).
  if (navigator.onLine) {
    try { await comLimite(usuario.getIdToken(true), 5000); } catch { /* segue com cache/sessão local */ }
  }
  const email = (usuario.email || "").toLowerCase();
  const agora = new Date().toISOString();

  // Administrador é quem tem documento em admins/{uid} (criado no console).
  try {
    const adminSnap = await lerDocComCache(fsMod.doc(db, "admins", usuario.uid));
    estado.ehAdmin = adminSnap.exists();
  } catch {
    estado.ehAdmin = false;
  }

  // Cadastro: nasce usuaria/pending; aprovação é do administrador ou
  // pelo resgate de convite por e-mail.
  const perfilRef = fsMod.doc(db, "profiles", usuario.uid);
  let perfilSnap;
  try {
    perfilSnap = await lerDocComCache(perfilRef);
  } catch (e) {
    const sessao = lerSessaoLocal(usuario.uid);
    if (!sessao || !erroDeRede(e)) throw e;
    estado.ehAdmin = !!sessao.ehAdmin;
    perfilSnap = { exists: () => true, data: () => sessao.perfil };
  }
  estado.perfilNovo = !perfilSnap.exists();
  if (estado.perfilNovo && !navigator.onLine) {
    throw Object.assign(new Error("Sem conexão para concluir o cadastro."),
      { code: "auth/network-request-failed" });
  }
  if (estado.perfilNovo) {
    await fsMod.setDoc(perfilRef, {
      email, nome: nomeCadastroGuardado(email), role: "usuaria",
      status: "pending", criadoEm: agora, atualizadoEm: agora,
    });
    perfilSnap = await lerDocComCache(perfilRef);
  }
  estado.perfil = perfilSnap.data();
  // Nome digitado ao criar a conta, confirmado por ela, completa o
  // cadastro em andamento. Conta antiga aprovada não recebe nome
  // guardado sem ela confirmar na tela de completar.
  if (!String(estado.perfil.nome || "").trim()
      && (estado.perfilNovo || estado.perfil.status === "pending")) {
    const nomeGuardado = nomeCadastroGuardado(email)
      || (estado.perfil.status === "pending"
        ? String(localStorage.getItem("mp-espera-nome") || "").trim() : "");
    if (nomeGuardado) {
      try {
        await fsMod.updateDoc(perfilRef,
          { nome: nomeGuardado, atualizadoEm: agora });
        estado.perfil = { ...estado.perfil, nome: nomeGuardado };
        localStorage.removeItem("mp-nome-cadastro");
        localStorage.removeItem("mp-espera-nome");
      } catch { /* completar nome pede na tela, sem travar aqui */ }
    }
  }

  if (estado.ehAdmin && (estado.perfil.role !== "admin" || estado.perfil.status !== "approved")) {
    // Primeiro acesso do administrador: o cadastro acompanha o admins/{uid}.
    await fsMod.updateDoc(perfilRef, { role: "admin", status: "approved", atualizadoEm: agora });
    estado.perfil = { ...estado.perfil, role: "admin", status: "approved" };
  }

  iniciarPresenca();
  estado.ultimoBackup = await carregarUltimoBackup(usuario.uid);
  if (estado.perfil.status === "disabled") {
    estado.tela = "desativada";
    render();
    return;
  }

  // Cadastro novo sem nome confirmado completa o nome antes de
  // seguir. Conta antiga sem nome não trava: entra normal e recebe
  // convite dispensável na tela principal para completar depois.
  if (estado.perfilNovo && !nomeCompletoValido(estado.perfil.nome)
      && !estado.ehAdmin) {
    estado.tela = "completar-nome";
    render();
    return;
  }

  if (estado.perfil.status !== "approved") {
    const nomeEspera = localStorage.getItem("mp-espera-nome");
    if (nomeEspera) {
      try {
        await fsMod.setDoc(fsMod.doc(db, "waitlist", email),
          { email, nome: nomeEspera, criadoEm: agora, status: "aguardando" });
        await fsMod.updateDoc(perfilRef, { nome: nomeEspera, atualizadoEm: agora });
        localStorage.removeItem("mp-espera-nome");
      } catch { /* mantém para tentar de novo */ }
    }
    // Resgate de convite por e-mail, se houver.
    let convite = null;
    try {
      convite = await fsMod.getDoc(fsMod.doc(db, "invites", email));
    } catch {
      convite = null;
    }
    let aprovadoPorEmail = false;
    if (convite && convite.exists()) {
      try {
        const lote = fsMod.writeBatch(db);
        lote.update(perfilRef, { status: "approved", atualizadoEm: agora });
        lote.delete(fsMod.doc(db, "invites", email));
        await lote.commit();
        estado.perfil = { ...estado.perfil, status: "approved" };
        aprovadoPorEmail = true;
      } catch {
        // Convite por e-mail recusado não pode travar o código digitado.
        aprovadoPorEmail = false;
      }
    }
    if (aprovadoPorEmail) {
      // aprovado pelo convite antigo só por e-mail
    } else if (codigoGuardado() && await tentarCodigoGuardado()) {
      // aprovado pelo código digitado ao criar a conta
    } else {
      try {
        const pedido = await fsMod.getDoc(fsMod.doc(db, "waitlist", email));
        estado.esperaStatus = pedido.exists() ? pedido.data().status : "";
      } catch {
        estado.esperaStatus = "";
      }
      estado.tela = "sem-convite";
      render();
      return;
    }
  }

  const ref = fsMod.doc(db, "users", usuario.uid);
  estado.fb.docRef = ref;
  let snap;
  try {
    snap = await lerDocComCache(ref);
  } catch (e) {
    const sessao = lerSessaoLocal(usuario.uid);
    if (!sessao || !erroDeRede(e)) throw e;
    snap = { exists: () => true, data: () => ({
      ...sessao.dados, atualizadoEm: sessao.baseAtualizadoEm || "",
    }) };
  }
  if (snap.exists()) {
    const d = snap.data();
    estado.versaoDadosServidor = d.ajustes?.versaoGravacao || d.versaoGravacao || "";
    estado.baseAtualizadoEm = d.atualizadoEm || "";
    estado.dados = {
      primeiroUsoFeito: !!d.primeiroUsoFeito,
      originais: d.originais || [],
      movimentacoes: d.movimentacoes || [],
      ajustes: d.ajustes || {},
      auditoria: d.auditoria || [],
    };
  } else {
    state_dados_vazio();
  }
  estado.ultimoJson = JSON.stringify(estado.dados);
  // Mudança feita offline neste aparelho não é sobrescrita pela
  // leitura ao reconectar: ela volta para a tela e sobe pelo salvar,
  // que confere se o servidor mudou desde a base guardada.
  const sessaoPendente = lerSessaoLocal(usuario.uid);
  if (sessaoPendente?.pendente
      && JSON.stringify(sessaoPendente.dados) !== estado.ultimoJson) {
    estado.dados = JSON.parse(JSON.stringify(sessaoPendente.dados));
    estado.baseAtualizadoEm = sessaoPendente.baseAtualizadoEm || estado.baseAtualizadoEm;
    estado.ultimoJson = JSON.stringify(estado.dados);
    estado.pendenteSincronizarLocal = true;
    salvar().then((ok) => { if (ok) guardarSessaoLocal(false); });
  }
  if (navigator.onLine) await aplicarConfiguracaoPendente(usuario.uid);
  if (estado.dados.primeiroUsoFeito) {
    estado.tela = "principal";
  } else if (estado.ehAdmin) {
    // Administrador não é obrigado ao primeiro uso para administrar.
    estado.aba = "administracao";
    estado.tela = "principal";
  } else {
    estado.tela = "primeiro-uso";
  }
  await abrirCalendarioPadraoSeHouver();
  estado.sessaoLocalOffline = false;
  guardarSessaoLocal(estado.pendenteSincronizarLocal);
  render();
  // Acompanha mudanças de outro aparelho e o estado de sincronização.
  if (estado.fb.pararEscuta) estado.fb.pararEscuta();
  estado.fb.pararEscuta = fsMod.onSnapshot(ref, { includeMetadataChanges: true }, (s) => {
    const estavaSincronizando = estado.sincronizando;
    estado.sincronizando = s.metadata.hasPendingWrites;
    if (estavaSincronizando && !estado.sincronizando) estado.atualizadoAgoraEm = Date.now();
    atualizarEstadoSync();
    if (!s.exists() || s.metadata.hasPendingWrites) return;
    const d = s.data();
    estado.versaoDadosServidor = d.ajustes?.versaoGravacao || d.versaoGravacao || estado.versaoDadosServidor;
    if (!s.metadata.hasPendingWrites) estado.baseAtualizadoEm = d.atualizadoEm || estado.baseAtualizadoEm;
    const novo = {
      primeiroUsoFeito: !!d.primeiroUsoFeito,
      originais: d.originais || [],
      movimentacoes: d.movimentacoes || [],
      ajustes: d.ajustes || {},
      auditoria: d.auditoria || [],
    };
    const json = JSON.stringify(novo);
    if (estado.modoVerComo) {
      // Mudança da conta do administrador durante a simulação fica
      // guardada para restaurar ao sair, sem tocar na cópia simulada.
      estado.modoVerComo.dadosAdmin = novo;
      estado.ultimoJson = json;
      return;
    }
    if (json !== estado.ultimoJson) {
      estado.dados = novo;
      estado.ultimoJson = json;
      guardarSessaoLocal(false);
      estado.atualizadoAgoraEm = Date.now();
      if (estado.tela === "principal") render();
      atualizarEstadoSync();
    }
  }, (e) => {
    if (e?.code === "permission-denied" && estado.perfil?.status === "disabled") {
      estado.tela = "desativada"; render(); return;
    }
    aviso("Não foi possível atualizar agora. Seus dados locais continuam aqui.");
  });
}

// Preenchimento autorizado (D83): administrador deixa só descontos
// pendentes para uma conta; ao abrir, a própria conta aplica como se
// ela tivesse configurado, com auditoria da origem, sem sobrescrever
// desconto já configurado e apagando o pendente depois de salvar.
async function aplicarConfiguracaoPendente(uid) {
  const { fsMod, db } = estado.fb;
  try {
    const refPendente = fsMod.doc(db, "configuracoesPendentes", uid);
    const snap = await fsMod.getDoc(refPendente);
    if (!snap.exists()) return;
    const pendente = snap.data() || {};
    const atuais = estado.dados.ajustes?.descontosFolha;
    if (Array.isArray(atuais) && atuais.length) {
      await fsMod.deleteDoc(refPendente);
      return;
    }
    const descontos = Array.isArray(pendente.descontosFolha)
      ? pendente.descontosFolha.slice(0, 20) : [];
    const conferencia = previsaoLiquida(100000, { descontosFolha: descontos });
    if (!descontos.length || conferencia.erros.length || !conferencia.configurado) return;
    estado.dados.ajustes = { ...estado.dados.ajustes,
      descontosFolha: descontos.map((d) => ({ ...d })) };
    auditar("ajustes", "descontos da folha preenchidos", {
      antes: { descontosFolha: [] },
      depois: { descontosFolha: descontos.map((d) => d.nome) },
      origem: String(pendente.origem || "preenchimento autorizado"),
    });
    if (await salvar()) await fsMod.deleteDoc(refPendente);
  } catch { /* pendente fica para a próxima abertura, sem travar o uso */ }
}

let timerEstadoSync = null;
function atualizarEstadoSync() {
  // Indicador discreto na tela principal: sincronizando, atualizado
  // (some sozinho) ou sem conexão com gravação pendente. No estado
  // normal, nada aparece.
  const el = document.getElementById("estado-sync");
  if (!el) return;
  clearTimeout(timerEstadoSync);
  if (estado.sincronizando && !navigator.onLine) {
    el.hidden = false; el.textContent = "Sem conexão. Salva ao voltar.";
  } else if (estado.sincronizando) {
    el.hidden = false; el.textContent = "Sincronizando…";
  } else if (Date.now() - estado.atualizadoAgoraEm < 6000) {
    el.hidden = false; el.textContent = "Atualizado ✓";
    timerEstadoSync = setTimeout(atualizarEstadoSync, 6100);
  } else {
    el.hidden = true; el.textContent = "";
  }
}
window.addEventListener("online", () => { atualizarEstadoSync(); if (estado.tela === "principal") render(); });
window.addEventListener("offline", () => { atualizarEstadoSync(); if (estado.tela === "principal") render(); });

function state_dados_vazio() {
  estado.dados = { primeiroUsoFeito: false, originais: [], movimentacoes: [], ajustes: {}, auditoria: [] };
}

// Auditoria encadeada: cada mudança relevante vira evento append-only
// ligado por hash ao anterior, como no miniapp.
function ambienteAuditoria() {
  const instalado = window.matchMedia?.("(display-mode: standalone)")?.matches
    || window.navigator.standalone === true;
  return {
    tipo: instalado ? "aplicativo instalado (PWA)" : "navegador",
    online: navigator.onLine,
    plataforma: String(navigator.userAgentData?.platform || navigator.platform || "").slice(0, 60),
    idioma: navigator.language || "",
    fuso: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
  };
}
// Auditoria super detalhada (D55): quem, quando, antes, depois,
// origem, versão do aplicativo e ambiente em cada evento. Valor da hora e
// janela nunca entram com valor, só o campo que mudou.
function auditar(acao, detalhe, extra = {}) {
  if (!estado.dados) return;
  const agora = new Date();
  estado.dados.auditoria = aplicarRetencaoAuditoria(
    registrarEventoAuditoria(estado.dados.auditoria, {
      id: novoId(), em: agora.toISOString(), acao, detalhe: String(detalhe || ""),
      quem: {
        uid: estado.usuario?.uid || "",
        nome: estado.perfil?.nome || estado.dados.ajustes?.nome || "",
        email: estado.usuario?.email || "",
        perfil: estado.ehAdmin ? "administrador" : (estado.perfil?.role || "usuaria"),
      },
      quando: { em: agora.toISOString(), fuso: Intl.DateTimeFormat().resolvedOptions().timeZone || "", fortaleza: formatarInstanteFortaleza(agora.toISOString()), fusoExibicao: "America/Fortaleza" },
      antes: sanitizarAuditoria(extra.antes ?? null),
      depois: sanitizarAuditoria(extra.depois ?? null),
      origem: extra.origem || estado.aba || estado.tela || "",
      versao: VERSAO,
      ambiente: ambienteAuditoria(),
    }), { agora: agora.toISOString() });
  estado.dados.ajustes = { ...estado.dados.ajustes, ancoraAuditoria: ancoraAuditoria(estado.dados.auditoria) };
}

// Backup automático no Drive da pessoa: uma vez por dia, ao salvar,
// se ela ligou nos Ajustes e o Drive está configurado e conectado.
// Sem Client ID configurado, não tenta nada e a tela explica.
let backupAutoTentadoEm = "";
async function tentarBackupAutomatico() {
  if (estado.modoVerComo) return;
  const a = ajustes();
  if (!a.backupAutomaticoDrive || !driveConfigurado()) return;
  const dia = hoje();
  if (String(a.ultimoBackupDrive || "").slice(0, 10) === dia || backupAutoTentadoEm === dia) return;
  backupAutoTentadoEm = dia;
  try {
    // Só os dados da própria pessoa vão ao Drive dela. Reabrir o
    // aplicativo tenta reconectar sem janela; se o Google pedir
    // autorização de novo, fica para ela tocar em Conectar.
    if (!driveConectado()) await conectarDrive(true);
    const backup = gerarBackup(estado.dados, VERSAO, new Date().toISOString());
    await enviarBackupDrive(backup, nomeArquivoBackup(new Date()));
    estado.dados.ajustes = { ...estado.dados.ajustes, ultimoBackupDrive: new Date().toISOString() };
    salvar();
    aviso("Backup automático enviado para o seu Drive.");
  } catch {
    // Silencioso: backup automático não pode travar o uso. O manual
    // continua nos Ajustes e o próximo salvamento tenta de novo amanhã.
  }
}

// Grava o documento único da pessoa. Sem internet, o Firestore guarda
// no aparelho e envia quando a conexão voltar.
let filaSalvar = Promise.resolve();
function salvar() {
  // Sem servidor carregado (partida offline): guarda no aparelho
  // como pendente e sobe ao reconectar, sem perder a mudança.
  if (!estado.fb) {
    estado.ultimoJson = JSON.stringify(estado.dados);
    guardarSessaoLocal(true);
    aviso("Sem conexão. Mudança guardada neste aparelho e sincroniza ao voltar.");
    return Promise.resolve(true);
  }
  // Simulação fiel: a função roda na cópia e responde como se
  // salvasse, mas nada sai do aparelho nem grava no servidor.
  if (estado.modoVerComo) return Promise.resolve(true);
  // Toda escrita audita: se a ação não registrou evento próprio,
  // registra aqui a diferença antes/depois contra o último salvo.
  try {
    const anterior = estado.ultimoJson ? JSON.parse(estado.ultimoJson) : null;
    const diferenca = anterior && diferencaAuditoria(anterior, estado.dados);
    const eventosAntes = anterior?.auditoria?.length || 0;
    if (diferenca && (estado.dados.auditoria?.length || 0) <= eventosAntes)
      auditar("alteracao", Object.keys(diferenca).join(", "),
        { antes: diferenca, depois: diferenca, origem: estado.aba || estado.tela });
  } catch { /* auditoria genérica nunca trava a gravação */ }
  // Fotografa o que esta gravação quer salvar; serializa para a
  // conferência não correr consigo. Devolve true só com a gravação
  // confirmada (ou na fila do aparelho sem conexão): mensagem de
  // sucesso só depois disso, nunca antes.
  const pretendido = JSON.stringify(estado.dados);
  filaSalvar = filaSalvar.then(() => salvarAgora(pretendido)).catch(() => false);
  return filaSalvar;
}
async function salvarAgora(pretendido) {
  // Trava de versão antiga: se os dados foram gravados por versão
  // mais nova, ou já existe versão nova publicada, não salva por
  // cima. Desfaz a mudança na tela e pede para atualizar antes.
  if (versaoMaisNova(estado.versaoDadosServidor, VERSAO) ||
      (estado.versaoNovaDetectada && versaoMaisNova(estado.versaoNovaDetectada, VERSAO))) {
    if (estado.ultimoJson) estado.dados = JSON.parse(estado.ultimoJson);
    versaoDispensada = null;
    mostrarAvisoAtualizacao();
    aviso("Versão nova disponível. Atualize antes de mexer, para não desfazer mudança feita em outro aparelho.");
    if (estado.tela === "principal") render();
    return false;
  }
  const { fsMod } = estado.fb;
  // Proteção contra sobrescrever mudança ainda não recebida: confere
  // no servidor se mudou desde o carregamento. Se mudou, não salva,
  // mostra a versão do servidor e pede para revisar. Sem conexão,
  // grava na fila do aparelho como antes, sem como conferir.
  if (navigator.onLine && fsMod.getDocFromServer) {
    try {
      const snapServidor = await fsMod.getDocFromServer(estado.fb.docRef);
      if (snapServidor.exists()) {
        const d = snapServidor.data();
        const dadosServidor = {
          primeiroUsoFeito: !!d.primeiroUsoFeito,
          originais: d.originais || [],
          movimentacoes: d.movimentacoes || [],
          ajustes: d.ajustes || {},
          auditoria: d.auditoria || [],
        };
        const jsonServidor = JSON.stringify(dadosServidor);
        if ((d.atualizadoEm || "") !== estado.baseAtualizadoEm &&
            jsonServidor !== estado.ultimoJson) {
          estado.dados = dadosServidor;
          estado.ultimoJson = jsonServidor;
          estado.baseAtualizadoEm = d.atualizadoEm || "";
          estado.versaoDadosServidor = d.ajustes?.versaoGravacao || d.versaoGravacao || estado.versaoDadosServidor;
          estado.atualizadoAgoraEm = Date.now();
          aviso("Houve atualização em outro lugar. Sua mudança não foi salva. Revise a agenda e tente de novo.");
          if (estado.tela === "principal") render();
          atualizarEstadoSync();
          return false;
        }
      }
    } catch { /* conferência falhou: segue e o erro de gravação avisa */ }
  }
  const dados = JSON.parse(pretendido);
  // A versão que gravou vai dentro de ajustes: campo novo no topo do
  // documento é recusado pelas regras do servidor (foi o defeito da
  // 1.15.20261228.1152, toda gravação sem permissão).
  dados.ajustes = { ...(dados.ajustes || {}), versaoGravacao: VERSAO };
  const jsonFinal = JSON.stringify(dados);
  const agoraIso = new Date().toISOString();
  const gravar = fsMod.setDoc(estado.fb.docRef, {
    schemaVersion: 1,
    primeiroUsoFeito: !!dados.primeiroUsoFeito,
    originais: dados.originais,
    movimentacoes: dados.movimentacoes,
    ajustes: dados.ajustes,
    auditoria: dados.auditoria || [],
    atualizadoEm: agoraIso,
  });
  if (!navigator.onLine) {
    // Sem conexão: fica na fila do aparelho e sobe ao voltar; o
    // indicador mostra a pendência. Erro ao subir avisa e desfaz.
    estado.dados = dados;
    estado.ultimoJson = jsonFinal;
    estado.baseAtualizadoEm = agoraIso;
    guardarSessaoLocal(true);
    gravar.then(() => guardarSessaoLocal(false)).catch((e) => aviso(mensagemErro(e)));
    tentarBackupAutomatico();
    return true;
  }
  try {
    await gravar;
  } catch (e) {
    // Não confirmou: desfaz na tela, sem mensagem de sucesso.
    if (JSON.stringify(estado.dados) === pretendido && estado.ultimoJson)
      estado.dados = JSON.parse(estado.ultimoJson);
    aviso("Não foi possível salvar: " + mensagemErro(e));
    if (estado.tela === "principal") render();
    return false;
  }
  estado.dados = dados;
  estado.ultimoJson = jsonFinal;
  estado.baseAtualizadoEm = agoraIso;
  guardarSessaoLocal(false);
  tentarBackupAutomatico();
  return true;
}

async function sair() {
  if (estado.modoVerComo) { sairModoVerComo(); return; }
  localStorage.removeItem("mp-convite-codigo");
  limparSessaoLocal();
  fecharFolha();
  if (estado.fb?.pararEscuta) estado.fb.pararEscuta();
  if (estado.fb?.authMod && estado.fb?.auth) {
    await estado.fb.authMod.signOut(estado.fb.auth);
  } else {
    estado.usuario = null;
    estado.dados = null;
    estado.perfil = null;
    estado.ehAdmin = false;
    estado.tela = "entrar";
    render();
  }
}

// ---------- telas de entrada ----------

function telaConfigPendente() {
  appEl.innerHTML = `
    <section class="cartao">
      <h2>Configuração pendente</h2>
      <p class="suave">Servidor de contas não ligado.</p>
    </section>`;
}

function telaEntrar() {
  const criar = estado.modoEntrar === "criar";
  const espera = criar && estado.abaCriar === "espera";
  appEl.innerHTML = `
    <section class="cartao entrada">
      ${criar ? `<button class="link-botao voltar" id="btn-voltar-entrar" type="button">← Voltar</button>` : ""}
      <h2>${criar ? "Criar conta" : "Entrar"}</h2>
      ${criar ? `<div class="tabs" role="tablist" aria-label="Convite ou lista de espera">
        <button type="button" role="tab" id="tab-convite" aria-selected="${!espera}">Tenho convite</button>
        <button type="button" role="tab" id="tab-espera" aria-selected="${espera}">Lista de espera</button>
      </div>` : ""}
      <button class="botao botao-google" id="btn-google" type="button"><svg class="icone-google" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/><path fill="#FF3D00" d="m6.306 14.691 6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/><path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/><path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44c11.045 0 20-8.955 20-20 0-1.341-.138-2.65-.389-3.917z"/></svg><span>Continuar com Google</span></button>
      <p class="suave divisor">ou</p>
      <form id="form-entrar" class="form-compacto" novalidate>
        ${criar ? camposNomeSobrenome({ prefixo: "campo", nome: estado.nomeDigitado, sobrenome: estado.sobrenomeDigitado }) : ""}
        ${espera ? "" : criar ? `<label class="campo">Código do convite
          <input type="text" id="campo-codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XX" value="${esc(formatarCodigo(codigoGuardado()))}" required>
        </label>` : ""}
        <label class="campo">E-mail
          <input type="email" id="campo-email" autocomplete="email" placeholder="voce@exemplo.com" value="${esc(estado.emailDigitado)}">
        </label>
        <label class="campo">Senha
          <span class="campo-senha">
            <input type="password" id="campo-senha" autocomplete="${criar ? "new-password" : "current-password"}" placeholder="Sua senha" minlength="6">
            <button class="link-botao" id="btn-ver-senha" type="button">Mostrar</button>
          </span>
          <small class="ajuda">Pelo menos 6 caracteres.</small>
        </label>
        ${criar ? "" : `<button class="botao recuperar-senha" id="btn-esqueci" type="button">Recuperar senha</button>
        <small class="ajuda">Escreva seu e-mail acima e toque em Recuperar senha. Enviaremos um link para criar uma nova.</small>`}
        ${estado.msgRecuperarSenha ? `<p class="msg-recuperar" role="status">${esc(estado.msgRecuperarSenha)}</p>` : ""}
        ${estado.erroEntrar ? `<p class="erro">${esc(estado.erroEntrar)}</p>` : ""}
        <button class="botao principal" type="submit">${espera ? "Entrar na lista" : criar ? "Criar conta" : "Entrar"}</button>
      </form>
      ${criar ? "" : `<div class="links">
        <button class="link-botao" id="btn-modo" type="button">Tenho um convite</button>
      </div>`}
    </section>`;
  // Campo digitado é a fonte: sincronizar a cada tecla para trocar
  // de aba não ressuscitar valor velho, e erro some ao corrigir.
  const campoEmail = document.getElementById("campo-email");
  campoEmail.addEventListener("input", () => {
    estado.emailDigitado = campoEmail.value;
    if (estado.erroEntrar) { estado.erroEntrar = ""; document.querySelector(".erro")?.remove(); }
  });
  sincronizarNomeSobrenome("campo", (parte, valor) => {
    if (parte === "nome") estado.nomeDigitado = valor; else estado.sobrenomeDigitado = valor;
    if (estado.erroEntrar) { estado.erroEntrar = ""; document.querySelector(".erro")?.remove(); }
  });
  const campoCodigoMascara = document.getElementById("campo-codigo");
  if (campoCodigoMascara) campoCodigoMascara.addEventListener("input", () => {
    campoCodigoMascara.value = formatarCodigo(campoCodigoMascara.value);
    guardarCodigoDigitado(campoCodigoMascara.value);
  });
  document.getElementById("btn-ver-senha").addEventListener("click", (e) => {
    const campoSenha = document.getElementById("campo-senha");
    campoSenha.type = campoSenha.type === "password" ? "text" : "password";
    e.currentTarget.textContent = campoSenha.type === "password" ? "Mostrar" : "Esconder";
  });
  document.getElementById("btn-google").addEventListener("click", async () => {
    estado.emailDigitado = document.getElementById("campo-email").value.trim();
    estado.nomeDigitado = document.getElementById("campo-nome")?.value.trim() || estado.nomeDigitado;
    estado.sobrenomeDigitado = document.getElementById("campo-sobrenome")?.value.trim() || estado.sobrenomeDigitado;
    const nomeCompletoGoogle = juntarNome(estado.nomeDigitado, estado.sobrenomeDigitado);
    if (criar && !nomeCompletoGoogle) { estado.erroEntrar = "Escreva nome e sobrenome para criar a conta."; render(); return; }
    if (criar) guardarNomeCadastro(nomeCompletoGoogle, estado.emailDigitado);
    if (espera) localStorage.setItem("mp-espera-nome", nomeCompletoGoogle);
    if (criar && !espera && normalizarCodigo(document.getElementById("campo-codigo")?.value).length !== 10) {
      estado.erroEntrar = "Escreva o código do convite com 10 letras e números."; render(); return;
    }
    const campoCodigo = document.getElementById("campo-codigo");
    if (campoCodigo) guardarCodigoDigitado(campoCodigo.value);
    try {
      const { authMod, auth } = estado.fb;
      await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider());
    } catch (e) { estado.erroEntrar = mensagemErro(e); render(); }
  });
  const voltar = document.getElementById("btn-voltar-entrar");
  if (voltar) voltar.addEventListener("click", () => { estado.emailDigitado = campoEmail.value; estado.modoEntrar = "entrar"; estado.erroEntrar = ""; render(); });
  const tabC = document.getElementById("tab-convite");
  if (tabC) tabC.addEventListener("click", () => { estado.emailDigitado = campoEmail.value; estado.erroEntrar = ""; estado.abaCriar = "convite"; render(); });
  const tabE = document.getElementById("tab-espera");
  if (tabE) tabE.addEventListener("click", () => { estado.emailDigitado = campoEmail.value; estado.erroEntrar = ""; estado.abaCriar = "espera"; render(); });
  const modo = document.getElementById("btn-modo");
  if (modo) modo.addEventListener("click", () => { estado.emailDigitado = campoEmail.value; estado.modoEntrar = "criar"; estado.abaCriar = "convite"; estado.erroEntrar = ""; render(); });
  document.getElementById("form-entrar").addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("campo-email").value.trim();
    const senha = document.getElementById("campo-senha").value;
    estado.emailDigitado = email;
    estado.nomeDigitado = document.getElementById("campo-nome")?.value.trim() || estado.nomeDigitado;
    estado.sobrenomeDigitado = document.getElementById("campo-sobrenome")?.value.trim() || estado.sobrenomeDigitado;
    const nomeCompletoCadastro = juntarNome(estado.nomeDigitado, estado.sobrenomeDigitado);
    if (criar && !nomeCompletoCadastro) { estado.erroEntrar = "Escreva nome e sobrenome para criar a conta."; render(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { estado.erroEntrar = "Escreva um e-mail válido."; render(); return; }
    if (senha.length < 6) { estado.erroEntrar = "A senha precisa de pelo menos 6 caracteres."; render(); return; }
    if (criar) guardarNomeCadastro(nomeCompletoCadastro, email);
    if (espera) localStorage.setItem("mp-espera-nome", nomeCompletoCadastro);
    const campoCodigo = document.getElementById("campo-codigo");
    if (campoCodigo && !guardarCodigoDigitado(campoCodigo.value)) {
      estado.erroEntrar = "Escreva o código do convite."; render(); return;
    }
    try {
      const { authMod, auth } = estado.fb;
      if (criar) {
        const cred = await authMod.createUserWithEmailAndPassword(auth, email, senha);
        await enviarLinkVerificacao(cred.user);
      } else {
        await authMod.signInWithEmailAndPassword(auth, email, senha);
      }
    } catch (erro) { estado.erroEntrar = mensagemErro(erro); render(); }
  });
  const esqueci = document.getElementById("btn-esqueci");
  if (esqueci) esqueci.addEventListener("click", async () => {
    const email = document.getElementById("campo-email").value.trim();
    estado.emailDigitado = email;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      estado.msgRecuperarSenha = "";
      estado.erroEntrar = "Escreva um e-mail válido acima para recuperar a senha.";
      render(); return;
    }
    esqueci.disabled = true;
    esqueci.textContent = "Enviando…";
    // Resposta igual exista conta ou não: nunca revelar cadastro.
    const resposta = "Se este e-mail tiver conta, enviamos um link para criar uma nova senha. Confira a caixa de entrada e o lixo eletrônico.";
    try {
      await estado.fb.authMod.sendPasswordResetEmail(estado.fb.auth, email);
      estado.erroEntrar = "";
      estado.msgRecuperarSenha = resposta;
    } catch (e) {
      if (["auth/user-not-found", "auth/invalid-credential", "auth/invalid-email"].includes(e?.code)) {
        estado.erroEntrar = "";
        estado.msgRecuperarSenha = resposta;
      } else if (e?.code === "auth/too-many-requests") {
        estado.msgRecuperarSenha = "";
        estado.erroEntrar = "Muitas tentativas. Aguarde um pouco e tente de novo.";
      } else if (e?.code === "auth/network-request-failed") {
        estado.msgRecuperarSenha = "";
        estado.erroEntrar = "Sem conexão. Tente de novo quando a internet voltar.";
      } else {
        estado.msgRecuperarSenha = "";
        estado.erroEntrar = "Não foi possível pedir a recuperação agora. Tente de novo.";
      }
    }
    render();
  });
}

function telaVerificarEmail() {
  appEl.innerHTML = `
    <section class="cartao">
      <h2>Confirme seu e-mail</h2>
      <p>Link enviado para <strong>${esc(estado.usuario.email)}</strong>.</p>
      <button class="botao principal" id="btn-ja-confirmei" type="button">Já confirmei, continuar</button>
      <button class="botao" id="btn-reenviar" type="button">Reenviar link</button>
      <button class="link-botao" id="btn-sair" type="button">Sair</button>
    </section>`;
  document.getElementById("btn-ja-confirmei").addEventListener("click", async (evento) => {
    const botao = evento.currentTarget;
    botao.disabled = true;
    botao.textContent = "Verificando…";
    try {
      await estado.usuario.reload();
      estado.usuario = estado.fb.auth.currentUser;
      if (!estado.usuario?.emailVerified) {
        aviso("Ainda não apareceu a confirmação. Confira o e-mail e tente de novo.");
        return;
      }
      // Token novo com email_verified=true; sem isso o Firestore
      // recusa e o botão parece não fazer nada.
      await estado.usuario.getIdToken(true);
      await entrarNaConta();
    } catch (e) {
      aviso(mensagemErro(e));
    } finally {
      if (document.body.contains(botao)) {
        botao.disabled = false;
        botao.textContent = "Já confirmei, continuar";
      }
    }
  });
  document.getElementById("btn-reenviar").addEventListener("click", async () => {
    try {
      await enviarLinkVerificacao(estado.usuario);
      aviso("Link reenviado.");
    } catch (e) { aviso(mensagemErro(e)); }
  });
  document.getElementById("btn-sair").addEventListener("click", sair);
}

// Cadastro novo que chegou sem nome confirmado (ex.: Google pela
// tela Entrar): completa o nome para concluir o cadastro. Campo
// nasce vazio, sem preencher nome do Google sem confirmação dela.
function telaCompletarNome() {
  appEl.innerHTML = `
    <section class="cartao entrada">
      <h2>Complete seu nome</h2>
      <p class="suave">Para concluir o cadastro da conta <strong>${esc(estado.usuario.email)}</strong>, escreva nome e sobrenome.</p>
      <form id="form-completar-nome" class="form-compacto" novalidate>
        ${camposNomeSobrenome({ prefixo: "campo", nome: estado.nomeDigitado || separarNome(estado.perfil?.nome).nome, sobrenome: estado.sobrenomeDigitado })}
        ${estado.erroEntrar ? `<p class="erro">${esc(estado.erroEntrar)}</p>` : ""}
        <button class="botao principal" type="submit">Salvar nome e continuar</button>
      </form>
      <button class="link-botao" id="btn-sair" type="button">Sair</button>
    </section>`;
  document.getElementById("btn-sair").addEventListener("click", sair);
  sincronizarNomeSobrenome("campo", (parte, valor) => {
    if (parte === "nome") estado.nomeDigitado = valor; else estado.sobrenomeDigitado = valor;
  });
  document.getElementById("form-completar-nome").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nome = lerNomeSobrenome("campo");
    if (!nome) { estado.erroEntrar = "Escreva nome e sobrenome para concluir o cadastro."; render(); return; }
    try {
      await salvarNomeConfirmado(nome);
      estado.erroEntrar = "";
      await entrarNaConta();
    } catch (erro) { estado.erroEntrar = mensagemErro(erro); render(); }
  });
}

function telaSemConvite() {
  appEl.innerHTML = `
    <section class="cartao">
      <h2>Entrada por convite</h2>
      <p>A conta <strong>${esc(estado.usuario.email)}</strong> ainda não tem convite.</p>
      ${nomeCompletoValido(estado.perfil?.nome) ? "" : camposNomeSobrenome({ prefixo: "campo-espera", nome: estado.nomeDigitado || separarNome(estado.perfil?.nome).nome, sobrenome: estado.sobrenomeDigitado })}
      <label class="campo">Código do convite
        <input type="text" id="campo-codigo-convite" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XX" value="${esc(formatarCodigo(codigoGuardado()))}">
      </label>
      ${estado.erroConvite ? `<p class="erro">${esc(estado.erroConvite)}</p>` : ""}
      <button class="botao principal" id="btn-usar-codigo" type="button">Usar código</button>
      ${estado.esperaStatus === "aguardando"
        ? `<p>Você já está na lista de espera. Quando aprovar, entre de novo com este e-mail.</p>`
        : estado.esperaStatus === "aprovado"
        ? `<p>Seu pedido foi aprovado. Se ainda não entrou, use o código recebido ou fale com quem administra.</p>`
        : estado.esperaStatus === "recusado"
        ? `<p>Pedido não aprovado. Você pode pedir de novo abaixo.</p>
           <button class="botao principal" id="btn-lista-espera" type="button">Pedir de novo</button>`
        : `<p class="suave">Sem convite, só pela lista de espera.</p>
           <button class="botao principal" id="btn-lista-espera" type="button">Entrar na lista de espera</button>`}
      <button class="link-botao" id="btn-sair" type="button">Sair</button>
    </section>`;
  document.getElementById("btn-sair").addEventListener("click", sair);
  sincronizarNomeSobrenome("campo-espera", (parte, valor) => {
    if (parte === "nome") estado.nomeDigitado = valor; else estado.sobrenomeDigitado = valor;
  });
  // Cadastro sem nome: nome confirmado é obrigatório para concluir,
  // seja usando código ou entrando na lista de espera.
  const exigirNome = async () => {
    if (nomeCompletoValido(estado.perfil?.nome)) return true;
    const nome = lerNomeSobrenome("campo-espera");
    if (!nome) {
      estado.erroConvite = "Escreva nome e sobrenome para concluir o cadastro.";
      render(); return false;
    }
    await salvarNomeConfirmado(nome);
    return true;
  };
  document.getElementById("btn-usar-codigo").addEventListener("click", async () => {
    const codigo = guardarCodigoDigitado(
      document.getElementById("campo-codigo-convite").value);
    if (!codigo) { estado.erroConvite = "Escreva o código do convite."; render(); return; }
    try {
      if (!await exigirNome()) return;
      await resgatarCodigoConvite(codigo);
      estado.erroConvite = "";
      entrarNaConta();
    } catch (e) { estado.erroConvite = e.message; render(); }
  });
  const btn = document.getElementById("btn-lista-espera");
  if (btn) btn.addEventListener("click", async () => {
    const email = (estado.usuario.email || "").toLowerCase();
    try {
      if (!await exigirNome()) return;
      const nome = String(estado.perfil?.nome || "").trim();
      const { fsMod, db } = estado.fb;
      await fsMod.setDoc(fsMod.doc(db, "waitlist", email), {
        email, nome, criadoEm: new Date().toISOString(), status: "aguardando",
      });
      estado.esperaStatus = "aguardando";
      render();
    } catch (e) { aviso(mensagemErro(e)); }
  });
}

function telaDesativada() {
  appEl.innerHTML = `
    <section class="cartao">
      <h2>Conta desativada</h2>
      <p>Conta <strong>${esc(estado.usuario.email)}</strong> desativada.</p>
      <button class="link-botao" id="btn-sair" type="button">Sair</button>
    </section>`;
  document.getElementById("btn-sair").addEventListener("click", sair);
}

function opcoesCapitais(selecionada) {
  return `<option value="">Escolha a capital…</option>` + CAPITAIS.map((c) =>
    `<option value="${c.uf}" ${c.uf === selecionada ? "selected" : ""}>${esc(c.capital)} (${c.uf})</option>`,
  ).join("");
}

function telaPrimeiroUso() {
  const a = ajustes();
  const passo = estado.passoPrimeiroUso || 1;
  const corpo = passo === 1 ? `
        <label class="campo">Seu nome
          <input type="text" id="pu-nome" autocomplete="name" maxlength="120" value="${esc(a.nome || estado.perfil?.nome || "")}">
        </label>
        <label class="campo">Sua cidade
          <select id="pu-capital">${opcoesCapitais(a.capitalUf)}</select>
        </label>
        <div class="grade-campos">
          <label class="campo">Plantão diurno começa
            ${campoHora("pu-inicio", a.inicioDiurno)}
          </label>
          <label class="campo">e termina
            ${campoHora("pu-fim", a.fimDiurno)}
          </label>
        </div>`
    : passo === 2 ? `
        <label class="campo">Limite de movimentações por mês
          <span class="ajuda">Troca e cedido contam. Extra não.</span>
          <input type="number" id="pu-limite" min="0" max="31" value="${a.limiteMovimentacoesMes}">
        </label>
        <div class="grade-campos">
          <label class="campo">Máximo de dias seguidos
            <input type="number" id="pu-max-seguidos" min="1" max="14" value="${a.maxDiasSeguidos}"></label>
          <label class="campo">Folga depois do máximo
            <input type="number" id="pu-folga-apos" min="0" max="14" value="${a.folgaAposMaximo}"></label>
        </div>`
    : `
        <p class="suave">Valor da hora opcional. Pode preencher depois nos Ajustes.</p>
        <div class="grade-campos">
          ${campoTaxa("pu-taxa-diurna-semana", "Diurna, dia de semana (R$/h)", a.taxaDiurnaSemanaCentavos)}
          ${campoTaxa("pu-taxa-diurna-fds", "Diurna, fim de semana (R$/h)", a.taxaDiurnaFdsCentavos)}
          ${campoTaxa("pu-taxa-noturna-semana", "Noturna, dia de semana (R$/h)", a.taxaNoturnaSemanaCentavos)}
          ${campoTaxa("pu-taxa-noturna-fds", "Noturna, fim de semana (R$/h)", a.taxaNoturnaFdsCentavos)}
          <label class="campo">Janela da folha começa no dia
            <input type="number" id="pu-janela-inicio" min="1" max="31" value="${a.janelaInicioDia}"></label>
          <label class="campo">e termina no dia
            <input type="number" id="pu-janela-fim" min="1" max="31" value="${a.janelaFimDia}"></label>
        </div>
        <button class="botao" id="btn-importar-pu" type="button">Já tenho um backup: importar</button>
        <input type="file" id="arquivo-importar-pu" accept="application/json,.json" hidden>`;
  appEl.innerHTML = `
    <section class="cartao">
      <h2>Primeiro uso</h2>
      <div class="progress" aria-hidden="true">${[1,2,3].map((i) => `<i class="${i <= passo ? "on" : ""}"></i>`).join("")}</div>
      <p class="suave">Passo ${passo} de 3 · tudo opcional</p>
      <form id="form-primeiro-uso" class="form-compacto">
        ${corpo}
        <div class="linha-botoes">
          ${passo > 1 ? `<button class="botao" id="pu-voltar" type="button">Voltar</button>` : ""}
          <button class="botao" id="pu-pular" type="button">Pular</button>
          <button class="botao principal" type="submit">${passo === 3 ? "Concluir" : "Continuar"}</button>
        </div>
        <button class="link-botao" id="pu-pular-tudo" type="button">Pular tudo e ir para o calendário</button>
      </form>
    </section>`;
  const concluirPrimeiroUso = () => {
    // Pular não apaga nome já confirmado no cadastro.
    if (!String(estado.dados.ajustes?.nome || "").trim() && estado.perfil?.nome) {
      estado.dados.ajustes = { ...estado.dados.ajustes, nome: estado.perfil.nome };
    }
    estado.dados.primeiroUsoFeito = true;
    estado.passoPrimeiroUso = 1;
    salvar();
    estado.tela = "principal";
    render();
  };
  const voltar = document.getElementById("pu-voltar");
  if (voltar) voltar.addEventListener("click", () => { estado.passoPrimeiroUso = passo - 1; render(); });
  // Pular não grava o passo: ficam os padrões (7h–19h, limite 3,
  // descanso 3 seguidos e 2 de folga, valores em branco, janela 21–20).
  document.getElementById("pu-pular").addEventListener("click", () => {
    if (passo < 3) { estado.passoPrimeiroUso = passo + 1; render(); return; }
    concluirPrimeiroUso();
  });
  document.getElementById("pu-pular-tudo").addEventListener("click", concluirPrimeiroUso);
  document.getElementById("form-primeiro-uso").addEventListener("submit", (e) => {
    e.preventDefault();
    const dados = { ...estado.dados.ajustes };
    if (passo === 1) {
      dados.nome = document.getElementById("pu-nome").value.trim()
        || String(estado.perfil?.nome || "").trim();
      if (dados.nome && dados.nome !== estado.perfil?.nome) {
        salvarNomeConfirmado(dados.nome).catch(() => {});
      }
      dados.capitalUf = document.getElementById("pu-capital").value;
      dados.inicioDiurno = lerHoraBr(document.getElementById("pu-inicio").value, "07:00");
      dados.fimDiurno = lerHoraBr(document.getElementById("pu-fim").value, "19:00");
    } else if (passo === 3) {
      dados.taxaDiurnaSemanaCentavos = lerTaxa("pu-taxa-diurna-semana");
      dados.taxaDiurnaFdsCentavos = lerTaxa("pu-taxa-diurna-fds");
      dados.taxaNoturnaSemanaCentavos = lerTaxa("pu-taxa-noturna-semana");
      dados.taxaNoturnaFdsCentavos = lerTaxa("pu-taxa-noturna-fds");
      const ji = numeroNaFaixa("pu-janela-inicio", 1, 31, 21), jf = numeroNaFaixa("pu-janela-fim", 1, 31, 20);
      if (!ji.valido || !jf.valido) { aviso("Janela da folha: dias entre 1 e 31."); return; }
      dados.janelaInicioDia = ji.valor; dados.janelaFimDia = jf.valor;
    } else if (passo === 2) {
      const lim = numeroNaFaixa("pu-limite", 0, 31, 3), seg = numeroNaFaixa("pu-max-seguidos", 1, 14, 3), fol = numeroNaFaixa("pu-folga-apos", 0, 14, 2);
      if (!lim.valido || !seg.valido || !fol.valido) { aviso("Confira limite e descanso: valores fora da faixa."); return; }
      dados.limiteMovimentacoesMes = lim.valor; dados.maxDiasSeguidos = seg.valor; dados.folgaAposMaximo = fol.valor;
    }
    estado.dados.ajustes = dados;
    if (passo < 3) { estado.passoPrimeiroUso = passo + 1; salvar(); render(); return; }
    estado.dados.primeiroUsoFeito = true;
    estado.passoPrimeiroUso = 1;
    salvar();
    estado.tela = "principal";
    render();
  });
  if (passo === 3) ligarImportacao("btn-importar-pu", "arquivo-importar-pu");
}

// ---------- tela principal ----------

function telaPrincipal() {
  // Conta antiga sem nome: convite para completar, dispensável e
  // sem travar o uso. Campo nasce vazio; só grava o que ela
  // escrever e confirmar em Salvar nome.
  const pedirNome = !nomeCompletoValido(nomeDaConta())
    && sessionStorage.getItem("mp-nome-depois") !== estado.usuario?.uid;
  appEl.innerHTML = `
    ${estado.modoVerComo ? `<section class="cartao"><h2>Vendo como ${esc(estado.modoVerComo.perfil.nome || "Sem nome")}</h2>
      <p class="suave">${esc(estado.modoVerComo.perfil.email || "")} · simulação, nada é salvo.</p>
      <button class="botao principal" id="btn-sair-ver-como" type="button">Sair do modo ver como usuário</button></section>` : ""}
    ${pedirNome ? `<section class="cartao">
      <h2>Complete seu nome</h2>
      <p class="suave">Sua conta ainda está sem nome e sobrenome. Escreva como quer aparecer. Pode deixar para depois, o aplicativo continua funcionando.</p>
      ${camposNomeSobrenome({ prefixo: "campo-completar", nome: estado.nomeCompletarDigitado || separarNome(nomeDaConta()).nome, sobrenome: estado.sobrenomeCompletarDigitado })}
      <div class="linha-botoes">
        <button class="botao principal" id="btn-completar-nome" type="button">Salvar nome</button>
        <button class="botao" id="btn-completar-nome-depois" type="button">Agora não</button>
      </div>
    </section>` : ""}
    <div id="conteudo-aba" style="display:flex;flex-direction:column;gap:14px"></div>
    <p class="estado-sync" id="estado-sync" hidden></p>`;
  if (pedirNome) {
    sincronizarNomeSobrenome("campo-completar", (parte, valor) => {
      if (parte === "nome") estado.nomeCompletarDigitado = valor; else estado.sobrenomeCompletarDigitado = valor;
    });
    document.getElementById("btn-completar-nome-depois").addEventListener("click", () => {
      sessionStorage.setItem("mp-nome-depois", estado.usuario.uid);
      render();
    });
    document.getElementById("btn-completar-nome").addEventListener("click", async (e) => {
      const nome = lerNomeSobrenome("campo-completar");
      if (!nome) { aviso("Escreva nome e sobrenome ou toque em Agora não."); return; }
      e.currentTarget.disabled = true;
      try {
        await salvarNomeConfirmado(nome);
        estado.nomeCompletarDigitado = ""; estado.sobrenomeCompletarDigitado = "";
        render();
        aviso("Nome salvo.");
      } catch (erro) {
        e.currentTarget.disabled = false;
        aviso(mensagemErro(erro));
      }
    });
  }
  document.getElementById("btn-sair-ver-como")?.addEventListener("click", sairModoVerComo);
  atualizarEstadoSync();
  const alvo = document.getElementById("conteudo-aba");
  if (estado.aba === "valores") renderValores(alvo);
  else if (estado.aba === "conta") renderConta(alvo);
  else if (estado.aba === "administracao" && estado.ehAdmin) renderAdministracao(alvo);
  else if (estado.aba === "agenda-usuario" && estado.ehAdmin) renderCalendario(alvo);
  else if (estado.aba === "ajustes") renderAjustes(alvo);
  else renderCalendario(alvo);
}

function voltarCalendario(alvo) {
  const b = document.createElement("button");
  b.className = "link-botao voltar"; b.type = "button"; b.textContent = "← Calendário";
  b.addEventListener("click", async () => {
    // Calendário padrão definido vale também ao voltar: abre a
    // agenda padrão, não a do administrador.
    if (!estado.modoVerComo && await abrirCalendarioPadraoSeHouver(true)) return;
    estado.aba = "calendario"; render();
  });
  alvo.prepend(b);
}


function dataClara(data){const d=new Date(data+"T12:00:00Z");return `${DIAS_SEMANA[d.getUTCDay()]}, ${fmtData(data)}`;}
function antesDepoisMov(m){
  const dia=(papel)=>m.dias.find(d=>d.papel===papel);
  if(m.tipo==="extra"){const d=dia("extra")||m.dias[0];return `Antes: folga em ${fmtData(d.data)} → Depois: trabalha Extra${m.origem==="cedido_colega"?" cedido por colega":m.origem==="vaga_aberta"?" de vaga aberta":""}.`;}
  if(m.tipo==="troca"){const c=dia("cedido"),r=dia("recebido");
    if(c&&r)return `Antes: trabalha em ${fmtData(c.data)} e folga em ${fmtData(r.data)} → Depois: folga em ${fmtData(c.data)} e trabalha (Troca) em ${fmtData(r.data)}.`;
    if(r)return `Depois: trabalha (Troca) em ${fmtData(r.data)}. Dia cedido não registrado no histórico antigo.`;
    if(c)return `Antes: trabalha em ${fmtData(c.data)} → Depois: folga em ${fmtData(c.data)}.`;}
  const c=dia("cedido")||m.dias[0];return `Antes: trabalha em ${fmtData(c.data)} → Depois: folga (Cedido) em ${fmtData(c.data)}.`;
}
function cartaoMovHistorico(m, desfazer=false){
  const tipo=m.tipo==="extra"?"extra":m.tipo==="troca"?"troca":"cedido";
  const rot=m.tipo==="extra"?"Extra":m.tipo==="troca"?"Troca ⇄":"Cedido";
  return `<article class="hist-cartao hist-${tipo}${m.desfeita?" hist-desfeita":""}">
    <div class="hist-topo"><span class="hist-selo ${tipo}">${rot}</span>
    <span class="hist-datas">${m.dias.map(d=>fmtData(d.data)).join(" ⇄ ")}</span>
    ${m.desfeita?'<span class="hist-estado">Desfeita</span>':desfazer?`<button class="botao botao-pequeno" type="button" data-desfazer-hist="${esc(m.id)}">Desfazer</button>`:""}</div>
    <p class="hist-antes-depois">${esc(antesDepoisMov(m))}</p>
    ${m.colega?`<p class="suave">Com ${esc(m.colega)}</p>`:""}</article>`;
}
function gruposHistoricoLimitados(movs, limite){
  // Limite é do total exibido (20 por vez), não de cada dia: cortar
  // grupo a grupo mostrava o histórico inteiro de uma vez. O dia
  // cortado pelo limite guarda quantas restam nele, para o botão
  // Mostrar mais deste dia aparecer dentro do próprio dia.
  let restantes=Math.max(limite||0,0); const grupos=[];
  for(const g of agruparHistoricoPorDia(movs)){
    if(restantes<=0) break;
    const movimentacoes=g.movimentacoes.slice(0,restantes);
    restantes-=movimentacoes.length;
    if(movimentacoes.length) grupos.push({...g,movimentacoes,totalNoDia:g.movimentacoes.length,restantesNoDia:g.movimentacoes.length-movimentacoes.length});
  }
  return grupos;
}
function botaoMaisHistoricoDia(g, admin=false){
  if(!g.restantesNoDia) return "";
  return admin
    ? botaoMostrarMais({ id: "btn-mais-historico-dia-admin", texto: "Mostrar mais deste dia", pequeno: true, atributos: `data-mais-historico-dia-admin="${esc(g.data)}"` })
    : botaoMostrarMais({ id: "btn-mais-historico-dia", texto: "Mostrar mais deste dia", pequeno: true, atributos: `data-mais-historico-dia="${esc(g.data)}"` });
}
function refocarSemRolar(id,pos,y){
  // Recriar o campo no render e focar sem preventScroll fazia a
  // página subir ao apagar com backspace. Foco volta sem rolar e
  // a posição guardada é restaurada.
  const n=document.getElementById(id);
  if(n){n.focus({preventScroll:true});try{n.setSelectionRange(pos,pos);}catch{}}
  window.scrollTo(0,y);
}
function mostrarMaisHistorico(admin=false){
  // Renderizar de novo recria o <details>: sem guardar o estado
  // aberto, Mostrar mais recolhia a seção inteira. Guarda aberto e
  // posição de rolagem, revela a próxima leva e volta ao mesmo ponto.
  const y=window.scrollY;
  if(admin){estado.historicoAdminAberto=true;estado.limiteHistoricoAdmin=(estado.limiteHistoricoAdmin||HISTORICO_POR_PAGINA)+HISTORICO_POR_PAGINA;}
  else{estado.historicoAberto=true;estado.limiteHistorico=(estado.limiteHistorico||HISTORICO_POR_PAGINA)+HISTORICO_POR_PAGINA;}
  render(); window.scrollTo(0,y);
}
function historicoHtml() {
  const movs = estado.dados.movimentacoes;
  if (!movs.length) return `<details class="historico secao"><summary>Histórico de movimentações</summary><p class="suave">Nenhuma movimentação ainda.</p></details>`;
  const meses = [...new Set(movs.flatMap((m) => m.dias.map((d) => d.data.slice(0, 7))))].sort().reverse();
  const filtradas = buscarHistorico(movs, estado.buscaHistorico).filter((m) =>
    (!estado.histTipo || m.tipo === estado.histTipo) &&
    (!estado.histMes || m.dias.some((d) => d.data.startsWith(estado.histMes))));
  const limite = estado.limiteHistorico || HISTORICO_POR_PAGINA;
  const grupos = gruposHistoricoLimitados(filtradas, limite);
  const visiveis = grupos.reduce((n,g)=>n+g.movimentacoes.length,0);
  return `<details class="historico secao" id="secao-historico" ${estado.historicoAberto||estado.buscaHistorico?"open":""}><summary>Histórico de movimentações</summary>
    ${campoBusca({ id: "busca-historico", rotulo: "Buscar no histórico", placeholder: "colega, data, extra, troca, cedido…", texto: estado.buscaHistorico })}
    <div class="grade-campos">
      <label class="campo">Mês
        <select id="hist-mes"><option value="">Todos</option>
        ${meses.map((mes) => `<option value="${mes}" ${estado.histMes === mes ? "selected" : ""}>${tituloMes(mes)}</option>`).join("")}
        </select></label>
      <label class="campo">Tipo
        <select id="hist-tipo"><option value="">Todos</option>
          <option value="extra" ${estado.histTipo === "extra" ? "selected" : ""}>Extra</option>
          <option value="troca" ${estado.histTipo === "troca" ? "selected" : ""}>Troca</option>
          <option value="cessao" ${estado.histTipo === "cessao" ? "selected" : ""}>Cedido</option>
        </select></label>
    </div>
    ${grupos.length ? grupos.map((g) => `
      <div class="historico-dia"><b>${dataClara(g.data)}</b>
      ${g.movimentacoes.map((m) => cartaoMovHistorico(m,true)).join("")}
      ${botaoMaisHistoricoDia(g)}
      </div>`).join("")
      : `<p class="suave">Nada nesta busca ou filtro.</p>`}
    ${botaoMostrarMais({ id: "btn-mais-historico", mostrar: filtradas.length > visiveis })}
  </details>`;
}

function textoAuditoria(dado) {
  if (dado === null || dado === undefined) return "nada";
  return JSON.stringify(dado, null, 1);
}
function auditoriaHtml() {
  const eventos = estado.dados.auditoria || [];
  const encontrados = buscarAuditoria(eventos, estado.buscaAuditoria);
  const limite = estado.limiteAuditoria || AUDITORIA_POR_PAGINA;
  const visiveis = encontrados.slice(0, limite);
  // Auditoria em seção que abre e fecha, como Histórico e Ajustes.
  // Busca e poucos por vez (D55); resultado da verificação visível.
  return `<details class="historico secao" ${estado.resultadoAuditoria || estado.buscaAuditoria ? "open" : ""}><summary>Auditoria</summary>
    ${eventos.length ? "" : `<p class="suave">Nenhum evento ainda.</p>`}
    Retenção: últimos ${RETENCAO_AUDITORIA.maxEventos} eventos e ${RETENCAO_AUDITORIA.maxDias} dias; o que sai vira marco na cadeia.</p>
    ${estado.resultadoAuditoria ? `<p>${esc(estado.resultadoAuditoria)}</p>` : ""}
    ${campoBusca({ id: "busca-auditoria", rotulo: "Buscar na auditoria", placeholder: "ação, pessoa, data, origem…", texto: estado.buscaAuditoria })}
    <button class="botao" type="button" id="btn-verificar-auditoria">Verificar integridade</button>
    ${visiveis.map((e) => `
      <details class="historico-dia"><summary>${esc(e.acao)} · ${esc(e.detalhe)}<br>
      <span class="suave">${esc(formatarInstanteFortaleza(e.quando?.em || e.em))} (Fortaleza)${e.quem?.nome || e.quem?.email ? " · " + esc(e.quem.nome || e.quem.email) : ""}${e.origem ? " · " + esc(e.origem) : ""}</span></summary>
      <p class="suave">Quem: ${esc(e.quem ? [e.quem.nome, e.quem.email, e.quem.perfil].filter(Boolean).join(" · ") : "não registrado (evento antigo)")}<br>
      Quando: ${esc(formatarInstanteFortaleza(e.quando?.em || e.em))} (Fortaleza)${e.quando?.fuso && e.quando.fuso !== "America/Fortaleza" ? " · aparelho em " + esc(e.quando.fuso) : ""}<br>
      Origem: ${esc(e.origem || "não registrada")} · Versão: ${esc(e.versao ? versaoExibidaRegistrada(e.versao) : "não registrada")}<br>
      Ambiente: ${esc(e.ambiente ? [e.ambiente.tipo, e.ambiente.online ? "com internet" : "sem internet", e.ambiente.plataforma, e.ambiente.fuso].filter(Boolean).join(" · ") : "não registrado")}</p>
      <p><b>Antes</b></p><pre class="auditoria-json">${esc(textoAuditoria(e.antes))}</pre>
      <p><b>Depois</b></p><pre class="auditoria-json">${esc(textoAuditoria(e.depois))}</pre>
      </details>`).join("")}
    ${botaoMostrarMais({ id: "btn-mais-auditoria", mostrar: encontrados.length > visiveis.length })}
  </details>`;
}

function exportarIcs() {
  if (estado.modoVerComo) { aviso("Exportação simulada: nenhum arquivo foi gerado."); return; }
  let ics;
  try { ics = gerarIcs(estado.dados.originais, estado.dados.movimentacoes, ajustes(), new Date().toISOString(), { fusoHorario: Intl.DateTimeFormat().resolvedOptions().timeZone }); }
  catch (e) { aviso(e.message); return; }
  const blob = new Blob([ics], { type: "text/calendar" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "meus-plantoes.ics";
  a.click();
  URL.revokeObjectURL(url);
  aviso("Calendário .ics exportado.");
}

function renderConta(alvo) {
  const a = ajustes();
  const perfilConta = estado.modoVerComo ? estado.modoVerComo.perfil : estado.perfil;
  const emailConta = estado.modoVerComo ? perfilConta?.email : estado.usuario?.email;
  const nome = a.nome || perfilConta?.nome || "Pessoa usuária";
  alvo.innerHTML = `
    <section class="cartao">
      <h2>Conta</h2>
      <div class="perfil">
        <button class="perfil-conta-foto" id="btn-foto-perfil-avatar" type="button" aria-label="Ver foto de perfil ampliada" title="Ver foto ampliada">${avatarHtml(nome, perfilConta?.foto)}<span class="perfil-foto-selo" aria-hidden="true">📷</span></button>
        ${estado.editandoNome
          ? `<div class="grow"><h2>${esc(nome)}</h2><p class="suave">${esc(emailConta || "")}</p></div>`
          : `<button class="perfil-nome-clicavel grow" type="button" id="btn-editar-nome" aria-label="Editar nome da conta" title="Editar nome"><h2>${esc(nome)}</h2><p class="suave">${esc(emailConta || "")}</p><span class="item-seta" aria-hidden="true">›</span></button>`}
      </div>
      <div class="item-conta"><div class="grow"><b>Foto de perfil</b><small>Opcional. Toque no redondo com suas iniciais ou foto para ver ampliada e trocar. Sem foto, aparecem suas iniciais.</small></div>
        ${perfilConta?.foto ? `<button class="botao" type="button" id="btn-remover-foto-perfil">Remover foto</button>` : ""}
        <input type="file" id="campo-foto-perfil" accept="image/jpeg,image/png,image/webp" hidden></div>
      ${estado.editandoNome ? `<div class="item-conta">
        <label class="campo grow">Nome da conta
          <input type="text" id="campo-nome-conta" autocomplete="name" maxlength="120" value="${esc(nome === "Pessoa usuária" ? "" : nome)}">
        </label>
        <button class="botao principal" type="button" id="btn-salvar-nome">Salvar</button>
        <button class="botao" type="button" id="btn-cancelar-nome">Cancelar</button>
      </div>` : ""}
      <div class="item-conta"><div class="grow"><b>${estado.modoVerComo ? "Simulação" : estado.sincronizando ? "Salvando…" : navigator.onLine ? "Sincronizado" : "Sem conexão"}</b><small>${estado.modoVerComo ? "Nada é salvo na conta" : estado.sincronizando ? "Gravação pendente" : navigator.onLine ? "Salvo na conta" : "Sincroniza ao voltar a conexão"}</small></div></div>
      ${itemClicavel({ titulo: "Valores", detalhe: "Previsão do mês", atributos: 'data-ir="valores"' })}
      ${itemClicavel({ titulo: "Ajustes", detalhe: "Cidade, horários, feriados e backup", atributos: 'data-ir="ajustes"' })}
      ${estado.ehAdmin && !estado.modoVerComo ? `${itemClicavel({ titulo: "Administração", detalhe: "Convites, lista de espera e agendas", atributos: 'data-ir="administracao"' })}` : ""}
      <div class="item-conta"><div class="grow"><b>Backup</b><small>${esc(textoUltimoBackup(estado.modoVerComo ? estado.ultimoBackupVerComo : estado.ultimoBackup))} · Exportar ou importar arquivo</small></div>
        <button class="botao" type="button" id="btn-exportar-conta">Exportar</button>
        <button class="botao" type="button" id="btn-importar-conta">Importar</button>
        <input type="file" id="arquivo-importar-conta" accept="application/json,.json" hidden></div>
      <div class="item-conta"><div class="grow"><b>Calendário do celular</b><small>Arquivo .ics com seus plantões</small></div>
        <button class="botao" type="button" id="btn-ics-conta">Exportar .ics</button></div>
      ${historicoHtml()}
      ${auditoriaHtml()}
      <button class="botao perigo" id="btn-sair-conta" type="button">Sair</button>
    </section>`;
  voltarCalendario(alvo);
  const campoFotoPerfil = document.getElementById("campo-foto-perfil");
  document.getElementById("btn-foto-perfil-avatar").addEventListener("click", () => abrirFotoAmpliada(nome));
  campoFotoPerfil.addEventListener("change", () => processarFotoPerfil(campoFotoPerfil));
  document.getElementById("btn-remover-foto-perfil")?.addEventListener("click", async () => {
    try { await salvarFotoPerfil(""); render(); aviso("Foto de perfil removida."); }
    catch (e) { aviso(mensagemErro(e)); }
  });
  const btnEditarNome = document.getElementById("btn-editar-nome");
  if (btnEditarNome) btnEditarNome.addEventListener("click", () => {
    estado.editandoNome = true; render();
  });
  const btnCancelarNome = document.getElementById("btn-cancelar-nome");
  if (btnCancelarNome) btnCancelarNome.addEventListener("click", () => {
    estado.editandoNome = false; render();
  });
  const btnSalvarNome = document.getElementById("btn-salvar-nome");
  if (btnSalvarNome) btnSalvarNome.addEventListener("click", async () => {
    const novoNome = document.getElementById("campo-nome-conta").value.trim();
    if (!novoNome) { aviso("Escreva o nome da conta."); return; }
    btnSalvarNome.disabled = true;
    try {
      if (estado.modoVerComo) {
        estado.modoVerComo.perfil = { ...estado.modoVerComo.perfil, nome: novoNome };
      } else {
        const { fsMod, db } = estado.fb;
        await fsMod.updateDoc(fsMod.doc(db, "profiles", estado.usuario.uid), {
          nome: novoNome, atualizadoEm: new Date().toISOString(),
        });
        estado.perfil = { ...estado.perfil, nome: novoNome };
      }
      estado.dados.ajustes = { ...estado.dados.ajustes, nome: novoNome };
      salvar();
      estado.editandoNome = false;
      render();
      aviso("Nome salvo.");
    } catch (e) {
      btnSalvarNome.disabled = false;
      aviso(mensagemErro(e));
    }
  });
  alvo.querySelectorAll("[data-ir]").forEach((b) =>
    b.addEventListener("click", () => { estado.aba = b.dataset.ir; render(); }));
  document.getElementById("btn-sair-conta").addEventListener("click", sair);
  document.getElementById("btn-exportar-conta").addEventListener("click", exportarArquivo);
  ligarImportacao("btn-importar-conta", "arquivo-importar-conta");
  document.getElementById("btn-ics-conta").addEventListener("click", exportarIcs);
  document.getElementById("secao-historico")?.addEventListener("toggle",(e)=>{estado.historicoAberto=e.currentTarget.open;});
  const histMes = document.getElementById("hist-mes");
  if (histMes) histMes.addEventListener("change", () => { estado.histMes = histMes.value; estado.limiteHistorico=HISTORICO_POR_PAGINA; estado.historicoAberto=true; render(); });
  const histTipo = document.getElementById("hist-tipo");
  if (histTipo) histTipo.addEventListener("change", () => { estado.histTipo = histTipo.value; estado.limiteHistorico=HISTORICO_POR_PAGINA; estado.historicoAberto=true; render(); });
  const buscaHist=document.getElementById("busca-historico");
  if(buscaHist)buscaHist.addEventListener("input",()=>{estado.buscaHistorico=buscaHist.value;estado.limiteHistorico=HISTORICO_POR_PAGINA;estado.historicoAberto=true;const pos=buscaHist.selectionStart;const y=window.scrollY;render();refocarSemRolar("busca-historico",pos,y);});
  const maisHist=document.getElementById("btn-mais-historico");
  if(maisHist)maisHist.addEventListener("click",()=>mostrarMaisHistorico(false));
  document.querySelectorAll("#btn-mais-historico-dia").forEach((b)=>b.addEventListener("click",()=>mostrarMaisHistorico(false)));
  const buscaAud = document.getElementById("busca-auditoria");
  if (buscaAud) buscaAud.addEventListener("input", () => {
    estado.buscaAuditoria = buscaAud.value;
    estado.limiteAuditoria = AUDITORIA_POR_PAGINA;
    const pos = buscaAud.selectionStart;
    render();
    const novo = document.getElementById("busca-auditoria");
    if (novo) { novo.focus(); novo.setSelectionRange(pos, pos); }
  });
  const btnMaisAud = document.getElementById("btn-mais-auditoria");
  if (btnMaisAud) btnMaisAud.addEventListener("click", () => {
    estado.limiteAuditoria = (estado.limiteAuditoria || AUDITORIA_POR_PAGINA) + AUDITORIA_POR_PAGINA;
    render();
  });
  const btnAud = document.getElementById("btn-verificar-auditoria");
  if (btnAud) btnAud.addEventListener("click", () => {
    const r = verificarAuditoria(estado.dados.auditoria || [], ajustes().ancoraAuditoria);
    estado.resultadoAuditoria = r.integra
      ? `Cadeia íntegra: ${r.eventos} evento(s) conferem.`
      : `Cadeia quebrada no evento ${r.quebrouEm + 1} de ${r.eventos}.`;
    render();
  });
  alvo.querySelectorAll("[data-desfazer-hist]").forEach((b) =>
    b.addEventListener("click", async () => {
      const mov = estado.dados.movimentacoes.find((m) => m.id === b.dataset.desfazerHist);
      if (mov && confirm("Desfazer esta movimentação?")) { const antesMov = JSON.parse(JSON.stringify(mov)); mov.desfeita = true; auditar("desfazer", mov.tipo, { antes: antesMov, depois: mov, origem: "historico" }); if (await salvar()) aviso("Movimentação desfeita."); render(); }
    }));
}

const ROTULO_TIPO = { original: "Original", extra: "Extra", troca: "Troca", cedido: "Cedido", folga: "Folga" };

function tipoDoDia(agenda, data) {
  const p = agenda.get(data);
  return p ? p.tipo : "folga";
}

function rotuloDia(agenda, data) {
  const p = agenda.get(data);
  if (!p) {
    const ontem = agenda.get(somarDias(data, -1));
    if (ontem && ontem.turno === "24h" && ontem.tipo !== "cedido") return "Folga após dobra";
    return "Folga";
  }
  if (p.tipo === "extra") {
    const mov = movimentacaoDoDia(data);
    return mov?.origem === "cedido_colega" ? "Extra · cedido" : "Extra";
  }
  return rotuloTipoDia(p);
}
function rotuloCalendarioDia(agenda, data) {
  const rotulo = rotuloDia(agenda, data);
  if (rotulo === "Extra · cedido")
    return `<span class="rotulo rotulo-duplo"><span>Extra</span><span class="rotulo-sub">cedido</span></span>`;
  return `<span class="rotulo">${rotulo}</span>`;
}
function diasProjetados(agenda, mes, a) {
  const projetados = new Set();
  if (a.projecaoLigada === false) return projetados;
  if (mes < mesDe(hoje())) return projetados;
  const anteriores = dadosAtivos().originais.map((o) => o.data).filter((d) => d < mes + "-01").sort();
  if (!anteriores.length) return projetados;
  const ancora = anteriores[anteriores.length - 1];
  const [ano, mesNum] = mes.split("-").map(Number);
  const ultimoDia = new Date(Date.UTC(ano, mesNum, 0)).getUTCDate();
  for (let d = 1; d <= ultimoDia; d++) {
    const data = `${mes}-${String(d).padStart(2, "0")}`;
    if (data <= hoje() || agenda.has(data)) continue;
    const diff = Math.round((Date.parse(data) - Date.parse(ancora)) / 86400000);
    if (diff % 3 === 0) projetados.add(data);
  }
  return projetados;
}
function faixaHoje(agenda) {
  const h = hoje();
  const p = agenda.get(h);
  const trabalhaHoje = p && p.tipo !== "cedido";
  let proximo = "";
  for (let i = 1; i <= 60; i++) {
    const data = somarDias(h, i);
    const q = agenda.get(data);
    const trabalha = q && q.tipo !== "cedido";
    if (trabalhaHoje && !trabalha) { proximo = i === 1 ? "Amanhã é folga 🎉" : `Próxima folga: ${diaSemana(data)}, ${fmtDataCurta(data)}`; break; }
    if (!trabalhaHoje && trabalha) { proximo = i === 1 ? "Amanhã tem plantão 💼" : `Próximo plantão: ${diaSemana(data)}, ${fmtDataCurta(data)}`; break; }
  }
  return `<div class="faixa-hoje"><b>${trabalhaHoje ? "Hoje tem plantão 💼" : "Hoje é folga 🎉"}</b>${proximo ? `<span>${proximo}</span>` : ""}</div>`;
}

function renderCalendario(alvo) {
  const visao = estado.modoVerComo;
  const dados = dadosAtivos();
  const a = ajustes();
  if (visao?.visaoCalendario) a.visaoCalendario = visao.visaoCalendario;
  const setMes = (novoMes) => { if (visao) visao.mes = novoMes; else estado.mes = novoMes; };
  if (!dados) { alvo.innerHTML = `<section class="cartao"><p>Carregando…</p></section>`; return; }
  const agenda = agendaEfetiva(dados.originais, dados.movimentacoes);
  const mes = visao ? visao.mes : estado.mes;
  const [ano, mesNum] = mes.split("-").map(Number);
  const primeiro = `${mes}-01`;
  const ultimoDia = new Date(Date.UTC(ano, mesNum, 0)).getUTCDate();
  const ultimo = `${mes}-${String(ultimoDia).padStart(2, "0")}`;
  const efetivos = [...agenda.entries()]
    .filter(([d, p]) => d.startsWith(mes) && p.tipo !== "cedido").length;
  const extras = [...agenda.entries()]
    .filter(([d, p]) => d.startsWith(mes) && p.tipo === "extra").length;
  const contam = movimentacoesQueContam(dados.movimentacoes, mes);

  const projetados = diasProjetados(agenda, mes, a);
  let corpo = "";
  if (a.visaoCalendario === "linha_do_tempo") {
    const linhas = [];
    for (let d = 1; d <= ultimoDia; d++) {
      const data = `${mes}-${String(d).padStart(2, "0")}`;
      const tipo = tipoDoDia(agenda, data);
      const p = agenda.get(data);
      const feriado = feriadoNaData(data, a);
      linhas.push(`
        <button type="button" class="tempo-dia ${projetados.has(data) ? "projecao" : ""} ${data === hoje() ? "hoje" : ""}" data-dia="${data}">
          <span class="selo ${classeVisualDia(p)}">${d}<br><small>${diaSemana(data).slice(0, 3)}</small></span>
          <span class="detalhe"><strong>${projetados.has(data) ? "Projeção" : rotuloDia(agenda, data)}</strong>
            ${p && tipo !== "cedido" ? `<span class="suave">${esc(rotuloTurno(p.turno))}</span>` : ""}
            ${feriado ? `<br><span class="suave">Feriado: ${esc(feriado.nome)}</span>` : ""}
          </span>
        </button>`);
    }
    corpo = `<div class="tempo-lista">${linhas.join("")}</div>`;
  } else {
    const inicioGrade = somarDias(primeiro, -new Date(primeiro + "T12:00:00Z").getUTCDay());
    const celulas = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"]
      .map((d) => `<div class="dia-semana">${d}</div>`);
    for (let i = 0; i < 42; i++) {
      const data = somarDias(inicioGrade, i);
      if (i >= 35 && data > ultimo && new Date(data + "T12:00:00Z").getUTCDay() === 0) break;
      const fora = !data.startsWith(mes);
      const tipo = tipoDoDia(agenda, data);
      const p = agenda.get(data);
      const feriado = fora ? null : feriadoNaData(data, a);
      const excecao = !p || fora || tipo === "cedido" ? "" : horaNoQuadro(p.turno, a);
      // Símbolo da troca abaixo da descrição do quadro, centralizado
      // e alinhado com número e rótulo, sem cópia no canto (D91).
      // Com horário fora do padrão, o símbolo divide a linha do
      // horário para o quadro não estourar a altura uniforme.
      const marcaTroca = !fora && ehDiaDeTroca(p)
        ? `<span class="troca-marca" title="Troca" aria-hidden="true">⇄</span>` : "";
      const rotuloAria = projetados.has(data) ? "Projeção"
        : classeVisualDia(p) === "trocado" ? "Folga por troca" : rotuloDia(agenda, data);
      celulas.push(`
        <button type="button" class="dia ${fora ? "fora" : projetados.has(data) ? "projecao" : classeVisualDia(p)} ${data === hoje() ? "hoje" : ""} ${estado.lancandoEscala && estado.escalaSelecionados.has(data) ? "selecionado" : ""}"
          data-dia="${data}" aria-label="${esc(fmtData(data))}, ${rotuloAria}${feriado ? ", feriado " + esc(feriado.nome) : ""}${data === hoje() ? ", hoje" : ""}">
          ${feriado ? `<span class="feriado-ponto" title="Feriado"></span>` : ""}
          <span class="numero">${Number(data.slice(8))}</span>
          ${fora ? "" : projetados.has(data) ? `<span class="rotulo">Projeção</span>` : `${rotuloCalendarioDia(agenda, data)}${excecao ? `<span class="rotulo horario">${excecao}${marcaTroca ? ` <span class="troca-marca-inline" aria-hidden="true">⇄</span>` : ""}</span>` : marcaTroca}`}
        </button>`);
    }
    corpo = `<div class="grade">${celulas.join("")}</div>`;
  }

  alvo.innerHTML = `
    ${faixaHoje(agenda)}
    <section class="cartao">
      <div class="cal-cabecalho">
        <button class="mes" id="mes-titulo" type="button">${tituloMes(mes)}</button>
        <button class="seta" id="mes-anterior" type="button" aria-label="Mês anterior">‹</button>
        <button class="hoje-btn" id="btn-hoje" type="button">Hoje</button>
        <button class="seta" id="mes-seguinte" type="button" aria-label="Próximo mês">›</button>
        <div class="visao" role="group" aria-label="Visão do calendário">
          <button type="button" data-visao="mes" aria-pressed="${a.visaoCalendario !== "linha_do_tempo"}" class="${a.visaoCalendario !== "linha_do_tempo" ? "ativa" : ""}">Mês</button>
          <button type="button" data-visao="linha_do_tempo" aria-pressed="${a.visaoCalendario === "linha_do_tempo"}" class="${a.visaoCalendario === "linha_do_tempo" ? "ativa" : ""}">Lista</button>
        </div>
      </div>
      ${corpo}
      <div class="legenda">
        <span><i class="amostra original"></i>Original</span>
        <span><i class="amostra extra"></i>Extra</span>
        <span><i class="amostra troca" aria-hidden="true">⇄</i>Troca</span>
        <span><i class="amostra trocado" aria-hidden="true">⇄</i>Folga por troca</span>
        <span><i class="amostra cedido"></i>Cedido</span>
        <span><i class="amostra folga"></i>Folga</span>
        <span><i class="amostra" style="background:#c98a12;border-radius:50%;width:9px;height:9px"></i>Feriado</span>
      </div>
      <div class="resumo-linha">
        <span>${projetados.size ? projetados.size + " dias projetados, sem escala fechada" : efetivos + " plantões no mês"}</span>
        <b>${contam} de ${a.limiteMovimentacoesMes} movimentações</b>
      </div>
      ${estado.lancandoEscala ? `
      <div class="alerta amarelo">Toque nos dias da escala de ${tituloMes(mes)}. Toque de novo para desmarcar.</div>
      <label class="campo">Turno
        <select id="escala-turno">
          <option value="diurno" ${estado.escalaTurno === "diurno" ? "selected" : ""}>Diurno</option>
          <option value="noturno" ${estado.escalaTurno === "noturno" ? "selected" : ""}>Noturno</option>
          <option value="24h" ${estado.escalaTurno === "24h" ? "selected" : ""}>24h</option>
        </select></label>
      <p>${estado.escalaSelecionados.size} dia(s) marcados.</p>
      <div class="linha-botoes">
        <button class="botao principal" id="escala-conferir" type="button">Conferir e lançar</button>
        <button class="botao" id="escala-cancelar" type="button">Cancelar</button>
      </div>` : `
      <div class="linha-botoes">
        <button class="botao" id="btn-lancar-escala" type="button">Lançar escala do mês</button>
      </div>`}
    </section>`;

  document.getElementById("mes-anterior").addEventListener("click", () => {
    setMes(somarMes(mes, -1)); render();
  });
  document.getElementById("mes-seguinte").addEventListener("click", () => {
    setMes(somarMes(mes, 1)); render();
  });
  document.getElementById("mes-titulo").addEventListener("click", () => abrirIrParaMes(undefined, mes, setMes));
  document.getElementById("btn-hoje").addEventListener("click", () => {
    setMes(mesDe(hoje())); render();
    document.querySelector(`[data-dia="${hoje()}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    document.querySelector(`[data-dia="${hoje()}"]`)?.focus();
  });
  alvo.querySelectorAll("[data-visao]").forEach((b) =>
    b.addEventListener("click", () => {
      estado.dados.ajustes = { ...estado.dados.ajustes, visaoCalendario: b.dataset.visao };
      salvar(); render();
    }));
  alvo.querySelectorAll("[data-dia]").forEach((b) =>
    b.addEventListener("click", () => {
      // Na simulação o detalhe é o mesmo da usuária, com ações na cópia.
      if (estado.lancandoEscala) {
        if (!b.dataset.dia.startsWith(mes)) return;
        if (estado.escalaSelecionados.has(b.dataset.dia)) estado.escalaSelecionados.delete(b.dataset.dia);
        else estado.escalaSelecionados.add(b.dataset.dia);
        render();
        return;
      }
      abrirDia(b.dataset.dia);
    }));
  const btnEscala = document.getElementById("btn-lancar-escala");
  if (btnEscala) btnEscala.addEventListener("click", () => {
    estado.lancandoEscala = true;
    estado.escalaSelecionados = new Set(
      estado.dados.originais.filter((o) => o.data.startsWith(mes)).map((o) => o.data));
    render();
  });
  const escalaTurno = document.getElementById("escala-turno");
  if (escalaTurno) escalaTurno.addEventListener("change", () => { estado.escalaTurno = escalaTurno.value; });
  const escalaCancelar = document.getElementById("escala-cancelar");
  if (escalaCancelar) escalaCancelar.addEventListener("click", () => {
    estado.lancandoEscala = false; estado.escalaSelecionados = new Set(); render();
  });
  const escalaConferir = document.getElementById("escala-conferir");
  if (escalaConferir) escalaConferir.addEventListener("click", () => {
    const selecionados = [...estado.escalaSelecionados].sort();
    const existentes = estado.dados.originais.filter((o) => o.data.startsWith(mes));
    const novos = selecionados.filter((d) => !existentes.some((o) => o.data === d));
    const removidos = existentes.filter((o) => !estado.escalaSelecionados.has(o.data));
    abrirFolha(`
      <h2 id="folha-titulo">Conferir escala de ${tituloMes(mes)}</h2>
      <p>${selecionados.length} dia(s) de plantão: ${selecionados.map((d) => fmtDataCurta(d)).join(", ") || "nenhum"}.</p>
      <p class="suave">${novos.length} novo(s), ${removidos.length} removido(s). O turno escolhido vale para todos os dias marcados, inclusive os já existentes. Movimentações não são apagadas.</p>
      <button class="botao principal" id="escala-confirmar" type="button">Lançar escala</button>`);
    document.getElementById("escala-confirmar").addEventListener("click", async () => {
      estado.dados.originais = [
        ...estado.dados.originais.filter((o) => !o.data.startsWith(mes)),
        ...selecionados.map((data) => ({
          id: existentes.find((o) => o.data === data)?.id || novoId(),
          data,
          turno: estado.escalaTurno,
        })),
      ].sort((x, y) => x.data.localeCompare(y.data));
      auditar("escala-mes", `${mes}: ${selecionados.length} dias`, { antes: existentes, depois: selecionados.map((data) => ({ data, turno: estado.escalaTurno })), origem: "calendario" });
      estado.lancandoEscala = false;
      estado.escalaSelecionados = new Set();
      fecharFolha(); if (await salvar()) aviso("Escala lançada."); render();
    });
  });
  // Arrastar para o lado troca de mês, como no miniapp.
  let toqueX = null, toqueY = null;
  alvo.addEventListener("touchstart", (e) => {
    toqueX = e.changedTouches[0].clientX; toqueY = e.changedTouches[0].clientY;
  }, { passive: true });
  alvo.addEventListener("touchend", (e) => {
    if (toqueX === null || estado.lancandoEscala) return;
    const dx = e.changedTouches[0].clientX - toqueX;
    const dy = e.changedTouches[0].clientY - toqueY;
    toqueX = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    setMes(somarMes(mes, dx < 0 ? 1 : -1));
    render();
  }, { passive: true });
}

function abrirIrParaMes(anoRascunho, mesAtual = estado.mes, setMes = (m) => { estado.mes = m; }) {
  const ano = Number.isInteger(anoRascunho) ? anoRascunho : Number(mesAtual.split("-")[0]);
  abrirFolha(`
    <h2 id="folha-titulo">Ir para mês e ano</h2>
    <div class="linha-botoes">
      <button class="botao" id="ano-anterior" type="button">‹ ${ano - 1}</button>
      <button class="botao" id="ano-seguinte" type="button">${ano + 1} ›</button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
      ${MESES.map((nome, i) =>
        `<button class="botao" type="button" data-mes-ir="${ano}-${String(i + 1).padStart(2, "0")}">${nome}</button>`).join("")}
    </div>
    <button class="botao principal" id="ir-hoje" type="button">Ir para hoje</button>`);
  const trocarAno = (novoAno) => abrirIrParaMes(novoAno, mesAtual, setMes);
  document.getElementById("ano-anterior").addEventListener("click", () => trocarAno(ano - 1));
  document.getElementById("ano-seguinte").addEventListener("click", () => trocarAno(ano + 1));
  document.querySelectorAll("[data-mes-ir]").forEach((b) =>
    b.addEventListener("click", () => { setMes(b.dataset.mesIr); fecharFolha(); render(); }));
  document.getElementById("ir-hoje").addEventListener("click", () => {
    setMes(mesDe(hoje())); fecharFolha(); render();
  });
}

// ---------- detalhe do dia e ações ----------

const ROTULO_ORIGEM = {
  vaga_aberta: "vaga aberta",
  cedido_colega: "cedido por colega",
  a_confirmar: "origem a confirmar",
};

function movimentacaoDoDia(data) {
  return [...dadosAtivos().movimentacoes].reverse().find(
    (m) => !m.desfeita && m.dias.some((d) => d.data === data));
}

function abrirDia(data) {
  const a = ajustes();
  const agenda = agendaEfetiva(estado.dados.originais, estado.dados.movimentacoes);
  const p = agenda.get(data);
  const tipo = tipoDoDia(agenda, data);
  const feriado = feriadoNaData(data, a);
  const original = estado.dados.originais.find((o) => o.data === data);
  const mov = movimentacaoDoDia(data);
  const cat = categoriaDoDia(data, a);
  const projetado = diasProjetados(agenda, mesDe(data), a).has(data);

  let descricao = "";
  if (projetado) descricao = "Ainda não registrado.";
  else if (tipo === "folga") descricao = rotuloDia(agenda, data) === "Folga após dobra"
    ? (a.inicioDiurno === "07:00" ? "" : `Sai às ${a.inicioDiurno}.`) : "";
  else if (tipo === "original") descricao = `${rotuloTurno(p.turno)}.`;
  else if (tipo === "cedido" && mov?.tipo === "troca") {
    descricao = descricaoCurtaTroca({ folga: true, colega: mov.colega, tempo: data < hoje() ? "passado" : data > hoje() ? "futuro" : "hoje" });
  }
  else if (tipo === "cedido") descricao = "Plantão cedido.";
  else if (tipo === "extra") {
    descricao = `${ROTULO_ORIGEM[mov?.origem] || "origem a confirmar"}, ${rotuloTurno(p.turno).toLowerCase()}.`;
  } else if (tipo === "troca") {
    descricao = descricaoCurtaTroca({ colega: mov?.colega, turno: rotuloTurno(p.turno), tempo: data < hoje() ? "passado" : data > hoje() ? "futuro" : "hoje" });
  }
  if (mov?.colega && mov.tipo !== "troca") descricao += ` Com ${mov.colega}.`;
  if (mov?.nota) descricao += ` ${mov.nota}`;
  const outroTroca = mov?.tipo === "troca"
    ? mov.dias.find((d) => d.data !== data)?.data : null;

  const opcoesTurno = (selecionado) => ["diurno", "noturno", "24h"].map((t) =>
    `<option value="${t}" ${t === selecionado ? "selected" : ""}>${rotuloTurno(t)}</option>`).join("");

  let acoes = "";
  if (tipo === "folga") {
    acoes = `
      <div class="dia-acoes">
        ${secaoCadastroPlantao({ tipo: "original", conteudo: `
          <label class="campo">Turno
            <select id="acao-turno">${opcoesTurno("diurno")}</select>
          </label>
          <button class="botao botao-acao botao-acao-original" id="acao-original" type="button">Marcar original</button>` })}
        ${secaoCadastroPlantao({ tipo: "extra", conteudo: `
          <div class="dia-campos">
            <label class="campo">Origem
              <select id="acao-origem">
                <option value="vaga_aberta">Vaga aberta</option>
                <option value="cedido_colega">Cedido por colega</option>
                <option value="a_confirmar">A confirmar</option>
              </select>
            </label>
            <label class="campo">Com quem foi (opcional)
              <input type="text" id="acao-colega">
            </label>
          </div>
          <button class="botao botao-acao botao-acao-extra" id="acao-extra" type="button">Marcar extra</button>` })}
        ${secaoCadastroPlantao({ tipo: "troca", conteudo: `
          <label class="campo">Trabalhar aqui e ceder qual dia seu?
            ${campoData("acao-troca-outro")}
          </label>
          <button class="botao botao-acao botao-acao-troca" id="acao-troca" type="button">Registrar troca</button>` })}
      </div>`;
  } else if (tipo === "cedido") {
    acoes = `
      <button class="botao principal" id="acao-desfazer" type="button">Desfazer a cessão ou troca</button>`;
  } else if (mov && tipo !== "original") {
    acoes = `<button class="botao perigo" id="acao-desfazer" type="button">Desfazer esta movimentação</button>`;
  } else {
    acoes = `
      <div class="dia-acoes">
        ${secaoCadastroPlantao({ tipo: "cedido", conteudo: `
          <label class="campo">Com quem foi (opcional)
            <input type="text" id="acao-colega">
          </label>
          <button class="botao botao-acao botao-acao-cedido" id="acao-ceder" type="button">Ceder este dia</button>` })}
        ${secaoCadastroPlantao({ tipo: "troca", conteudo: `
          <label class="campo">Ceder este dia e trabalhar em qual outro?
            ${campoData("acao-troca-outro")}
          </label>
          <button class="botao botao-acao botao-acao-troca" id="acao-troca" type="button">Registrar troca</button>` })}
      </div>
      ${mov ? `<button class="botao perigo" id="acao-desfazer" type="button">Desfazer esta movimentação</button>` : ""}
      ${original && tipo === "original" ? `<button class="botao perigo" id="acao-remover-original" type="button">Remover da escala original</button>` : ""}`;
  }

  abrirFolha(`
    <div class="dia-detalhe ${projetado ? "projecao" : classeVisualDia(p)}">
      <div class="dia-detalhe-topo">
        <div>
          <h2 id="folha-titulo">${fmtData(data)}</h2>
          <p class="suave">${diaSemana(data)}${cat === "feriado" ? " · valor de fim de semana" : cat === "fds" ? " · fim de semana" : ""}</p>
        </div>
        <span class="dia-selo">${projetado ? "Projeção" : rotuloDia(agenda, data)}</span>
      </div>
      ${feriado ? `<p class="dia-feriado">Feriado ${feriado.camada}: <strong>${esc(feriado.nome)}</strong></p>` : ""}
      ${descricao ? `<p class="dia-descricao">${esc(descricao)}</p>` : ""}
    </div>
    ${botaoOutroDiaTroca({ folga: tipo === "cedido", data: outroTroca ? fmtData(outroTroca) : "", tempo: !outroTroca || outroTroca === hoje() ? "hoje" : outroTroca < hoje() ? "passado" : "futuro" })}
    ${(p?.conflitos || []).map((c) => `<div class="alerta amarelo">${esc(c.texto)}</div>`).join("")}
    <div id="acao-alertas"></div>
    ${acoes}`);
  // Fechar pelo padrão único do popup: X, fora, arrastar ou voltar.
  if (outroTroca) document.getElementById("dia-outro-troca").addEventListener("click", () => {
    estado.mes = mesDe(outroTroca); render(); abrirDia(outroTroca);
  });

  const campo = (id) => document.getElementById(id);
  if (campo("acao-original")) campo("acao-original").addEventListener("click", async () => {
    const novoOriginal = { id: novoId(), data, turno: campo("acao-turno").value };
    estado.dados.originais.push(novoOriginal);
    auditar("original", data, { antes: null, depois: novoOriginal, origem: "detalhe-do-dia" });
    fecharFolha(); if (await salvar()) aviso("Plantão original marcado."); render();
  });
  if (campo("acao-extra")) campo("acao-extra").addEventListener("click", () => {
    confirmarMovimentacao({
      id: novoId(), tipo: "extra", origem: campo("acao-origem").value,
      colega: campo("acao-colega").value.trim(), nota: "", desfeita: false,
      dias: [{ data, papel: "extra", turno: campo("acao-turno").value }],
    });
  });
  if (campo("acao-ceder")) campo("acao-ceder").addEventListener("click", () => {
    confirmarMovimentacao({
      id: novoId(), tipo: "cessao", origem: null,
      colega: campo("acao-colega")?.value.trim() || "", nota: "", desfeita: false,
      dias: [{ data, papel: "cedido", turno: p.turno }],
    });
  });
  if (campo("acao-troca")) campo("acao-troca").addEventListener("click", () => {
    const outro = lerDataBr(campo("acao-troca-outro").value);
    if (!outro) { aviso("Escolha o outro dia da troca no calendário."); return; }
    if (outro === data) { aviso("Os dois dias da troca precisam ser diferentes."); return; }
    const trabalho = diasDeTrabalho(agenda);
    const aposDobra = (d) => { const q = agenda.get(somarDias(d, -1)); return q?.turno === "24h" && q.tipo !== "cedido"; };
    if (aposDobra(outro)) { aviso("O outro dia é folga após dobra de 24h, já ocupado."); return; }
    if (tipo === "folga") {
      if (agenda.get(outro)?.tipo !== "original") {
        aviso(trabalho.has(outro)
          ? `Você já tem plantão em ${fmtData(outro)} (${rotuloDia(agenda, outro)}). Para trocar, o dia a ceder precisa ser da sua escala original. Nada foi registrado.`
          : "O dia a ceder precisa ser um dia de plantão da sua escala original. Nada foi registrado.");
        return;
      }
      confirmarMovimentacao({
        id: novoId(), tipo: "troca", origem: null,
        colega: campo("acao-colega")?.value.trim() || "", nota: "", desfeita: false,
        dias: [
          { data: outro, papel: "cedido", turno: agenda.get(outro)?.turno || "diurno" },
          { data, papel: "recebido", turno: campo("acao-turno").value },
        ],
      });
    } else {
      if (trabalho.has(outro)) { aviso(`Você já tem plantão em ${fmtData(outro)} (${rotuloDia(agenda, outro)}). Para trocar, escolha um dia de folga para trabalhar. Nada foi registrado.`); return; }
      confirmarMovimentacao({
        id: novoId(), tipo: "troca", origem: null,
        colega: campo("acao-colega")?.value.trim() || "", nota: "", desfeita: false,
        dias: [
          { data, papel: "cedido", turno: p.turno },
          { data: outro, papel: "recebido", turno: p.turno },
        ],
      });
    }
  });
  if (campo("acao-desfazer")) campo("acao-desfazer").addEventListener("click", async () => {
    if (mov) { const antesMov = JSON.parse(JSON.stringify(mov)); mov.desfeita = true; auditar("desfazer", mov.tipo + " " + data, { antes: antesMov, depois: mov, origem: "detalhe-do-dia" }); }
    fecharFolha(); if (await salvar()) aviso("Movimentação desfeita."); render();
  });
  if (campo("acao-remover-original")) campo("acao-remover-original").addEventListener("click", () => {
    abrirFolha(`
      <h2 id="folha-titulo">Remover da escala original?</h2>
      <p>O plantão de ${fmtData(data)} sai da escala original. Movimentações não apagam a original; esta remoção é só para corrigir lançamento errado.</p>
      <button class="botao perigo" id="confirmar-remover" type="button">Remover</button>`);
    document.getElementById("confirmar-remover").addEventListener("click", async () => {
      const removidoOriginal = estado.dados.originais.find((o) => o.data === data) || null;
      estado.dados.originais = estado.dados.originais.filter((o) => o.data !== data);
      auditar("remover-original", data, { antes: removidoOriginal, depois: null, origem: "detalhe-do-dia" });
      fecharFolha(); if (await salvar()) aviso("Plantão original removido."); render();
    });
  });
}

// Simula descanso e limite antes de gravar. Alerta nunca impede:
// a pessoa confirma e salva mesmo assim, se quiser.
function confirmarMovimentacao(candidata) {
  // Troca para dia já de plantão não registra (D48): aviso simples e
  // para aqui, sem opção de salvar mesmo assim. Descanso e limite
  // seguem só alertando, abaixo.
  const impedimento = impedimentoMovimentacao(
    estado.dados.originais, estado.dados.movimentacoes, candidata);
  if (impedimento) { aviso(impedimento); return; }
  const { alertas } = simular(
    estado.dados.originais, estado.dados.movimentacoes, candidata, ajustes());
  const gravar = async () => {
    estado.dados.movimentacoes.push(candidata);
    auditar("movimentacao", candidata.tipo + " " + candidata.dias.map((d) => d.data).join(","), { antes: null, depois: candidata, origem: "detalhe-do-dia" });
    fecharFolha(); if (await salvar()) aviso("Movimentação registrada."); render();
  };
  if (!alertas.length) { gravar(); return; }
  const caixa = document.getElementById("acao-alertas");
  const sugestoes = sugerirDiasVizinhos(
    estado.dados.originais, estado.dados.movimentacoes, candidata, ajustes());
  caixa.innerHTML = alertas.map((al) =>
    `<div class="alerta ${al.nivel}">${esc(al.texto)}</div>`).join("") +
    (sugestoes.length ? `<p><b>Dias vizinhos melhores:</b></p>` + sugestoes.map((sg) =>
      `<button class="botao" type="button" data-sugestao="${sg.data}">${diaSemana(sg.data)}, ${fmtDataCurta(sg.data)}${sg.alertas.length ? "" : " · sem alerta"}</button>`).join("") : "") + `
    <button class="botao principal" id="acao-salvar-mesmo-assim" type="button" style="margin-top:10px">Salvar mesmo assim</button>`;
  document.getElementById("acao-salvar-mesmo-assim").addEventListener("click", gravar);
  caixa.querySelectorAll("[data-sugestao]").forEach((b) =>
    b.addEventListener("click", () => {
      const papelAlvo = candidata.tipo === "extra" ? "extra" : "recebido";
      confirmarMovimentacao({
        ...candidata,
        dias: candidata.dias.map((d) => d.papel === papelAlvo ? { ...d, data: b.dataset.sugestao } : d),
      });
    }));
  caixa.scrollIntoView({ behavior: "smooth", block: "center" });
}

// ---------- valores ----------

function renderValores(alvo) {
  const a = ajustes();
  const prev = previsaoDaJanela(
    estado.dados.originais, estado.dados.movimentacoes, a, estado.refValores);
  // IRRF pela tabela do mês do pagamento, mês seguinte ao fim da
  // janela da folha, como no demonstrativo conferido (D108).
  const liq = previsaoLiquida(prev.totalCentavos, a, somarDias(prev.janela.fim, 15).slice(0, 7));
  const linhas = [
    ["Diurna, dia de semana", prev.categorias.diurnaSemana],
    ["Diurna, fim de semana e feriado", prev.categorias.diurnaFds],
    ["Noturna, dia de semana", prev.categorias.noturnaSemana],
    ["Noturna, fim de semana e feriado", prev.categorias.noturnaFds],
  ].filter(([, c]) => c.horas > 0);
  alvo.innerHTML = `
    <details class="cartao secao" open><summary>Previsão de valores</summary>
      <div class="previsao-periodo">
        <button class="seta" id="janela-anterior" type="button" aria-label="Janela anterior">‹</button>
        <div class="previsao-periodo-texto">${fmtDataCurta(prev.janela.inicio)} a ${fmtDataCurta(prev.janela.fim)}</div>
        <button class="seta" id="janela-seguinte" type="button" aria-label="Próxima janela">›</button>
      </div>
      <div class="previsao-grade">
      <div class="previsao-destaque">
        <span class="previsao-rotulo">Valor bruto previsto</span>
        <strong class="previsao-total">${prev.totalCentavos === null ? "incompleto" : formatarReais(prev.totalCentavos)}</strong>
        <span class="previsao-folha">${prev.plantoes} ${prev.plantoes === 1 ? "plantão" : "plantões"} na folha</span>
      </div>
      <div class="previsao-destaque">
        <span class="previsao-rotulo">Valor líquido previsto</span>
        <strong class="previsao-total">${liq.liquidoCentavos === null ? (liq.configurado ? "incompleto" : "não configurado") : formatarReais(liq.liquidoCentavos)}</strong>
        ${liq.configurado ? `<div class="previsao-descontos">${liq.itens.map((i) => `<div class="previsao-desconto"><span class="previsao-desconto-info"><strong>${esc(i.nome)}</strong><small>${esc(i.base)}</small></span><span class="previsao-desconto-valor">-${i.valorCentavos === null ? "incompleto" : formatarReais(i.valorCentavos)}</span></div>`).join("")}
        <div class="previsao-desconto total"><span class="previsao-desconto-info"><strong>Total de descontos</strong></span><span class="previsao-desconto-valor">${liq.totalDescontosCentavos === null ? "incompleto" : "-" + formatarReais(liq.totalDescontosCentavos)}</span></div></div>`
        : `<span class="previsao-folha">Adicione um desconto abaixo para ver o líquido. Nenhum percentual é aplicado sozinho.</span>`}
        ${liq.erros.map((e) => `<div class="alerta amarelo">${esc(e)}</div>`).join("")}
      </div>
      </div>
      ${linhas.length ? `
      <details class="previsao-detalhe"><summary>Detalhe por categoria</summary>
      <table class="valores">
        <tr><th>Categoria</th><th>Horas</th><th>Valor</th></tr>
        ${linhas.map(([nome, c]) => `
          <tr><td>${nome}</td><td>${c.horas.toLocaleString("pt-BR")}h</td>
          <td>${c.valorCentavos === null ? "sem valor da hora" : formatarReais(c.valorCentavos)}</td></tr>`).join("")}
        <tr class="total"><td>Total previsto</td><td></td>
          <td>${(prev.temTaxaFaltando || prev.totalCentavos === null) ? "incompleto" : formatarReais(prev.totalCentavos)}</td></tr>
      </table></details>` : `<p>Nenhum plantão nesta janela ainda.</p>`}
      ${prev.temTaxaFaltando ? `<p class="suave">Falta valor da hora nos Ajustes.</p>` : ""}
      ${(prev.erros || []).map((e) => `<div class="alerta amarelo">${esc(e)}</div>`).join("")}
      ${prev.janela.fimAjustado ? `<p class="suave">Fim da janela ajustado para cobrir todos os dias sem sobrepor.</p>` : ""}
    </details>
    <section class="cartao">${secaoDescontosFolha(a.descontosFolha)}</section>
    <details class="cartao secao"><summary>Conferir demonstrativo</summary>
      <p class="suave">Digite as horas do demonstrativo desta janela.</p>
      <div class="grade-campos">
        ${[["diurnaSemana","Diurna, semana"],["diurnaFds","Diurna, fim de semana"],
           ["noturnaSemana","Noturna, semana"],["noturnaFds","Noturna, fim de semana"]]
          .map(([chave, rotulo]) => `<label class="campo">${rotulo} (h)
            <input type="text" inputmode="decimal" id="demo-${chave}"
              value="${esc(estado.demonstrativo[chave] ?? "")}" placeholder="0"></label>`).join("")}
      </div>
      <button class="botao principal" id="btn-conferir-demo" type="button">Conferir</button>
      <div id="demo-resultado"></div>
    </details>`;
  voltarCalendario(alvo);
  document.getElementById("janela-anterior").addEventListener("click", () => {
    estado.refValores = somarDias(prev.janela.inicio, -1); render();
  });
  document.getElementById("janela-seguinte").addEventListener("click", () => {
    estado.refValores = somarDias(prev.janela.fim, 1); render();
  });
  // Desconto editado não salva sozinho (D104): cartão marca
  // Alterado, não salvo; Atualizar ou Salvar grava só aquele
  // desconto; Cancelar volta aos valores salvos sem gravar.
  const lerDesconto = (d, i) => {
    const tipoLido = document.getElementById(`desc-tipo-${i}`)?.value;
    const tipo = tipoLido === "fixo" || tipoLido === "irrf" ? tipoLido : "percentual";
    const bruto = String(document.getElementById(`desc-valor-${i}`)?.value ?? "").trim().replace(/\./g, "").replace(",", ".");
    const numero = bruto === "" ? null : Number(bruto);
    return { id: d.id || `desconto-${i + 1}`,
      nome: String(document.getElementById(`desc-nome-${i}`)?.value || "Desconto").trim() || "Desconto",
      tipo, baseCalculo: document.getElementById(`desc-base-${i}`)?.value === "apos_primeiro" ? "apos_primeiro" : "bruto",
      percentual: tipo === "percentual" && Number.isFinite(numero) ? numero : null,
      valorCentavos: tipo === "fixo" && Number.isFinite(numero) ? Math.round(numero * 100) : null,
      dependentes: tipo === "irrf" && Number.isFinite(numero) ? Math.max(0, Math.floor(numero)) : 0,
      descontoSimplificado: tipo === "irrf" && !!document.getElementById(`desc-simplificado-${i}`)?.checked,
      ativo: !!document.getElementById(`desc-ativo-${i}`)?.checked };
  };
  const marcarDescontoAlterado = (i) => {
    const cartao = alvo.querySelector(`[data-desconto-cartao="${i}"]`);
    if (!cartao) return;
    cartao.classList.add("alterado");
    const estadoEl = cartao.querySelector(`[data-desconto-estado="${i}"]`);
    if (estadoEl) estadoEl.textContent = "Alterado, não salvo";
    document.getElementById(`desc-salvar-${i}`)?.removeAttribute("disabled");
    document.getElementById(`desc-cancelar-${i}`)?.removeAttribute("disabled");
    const tipo = document.getElementById(`desc-tipo-${i}`)?.value;
    const base = cartao.querySelector(`[data-desconto-base="${i}"]`);
    if (base) base.hidden = tipo === "fixo" || tipo === "irrf";
    const simplificado = cartao.querySelector(`[data-desconto-simplificado="${i}"]`);
    if (simplificado) simplificado.hidden = tipo !== "irrf";
  };
  alvo.querySelectorAll("[data-desconto-cartao] input, [data-desconto-cartao] select")
    .forEach((el) => {
      const i = el.closest("[data-desconto-cartao]")?.dataset.descontoCartao;
      el.addEventListener("input", () => marcarDescontoAlterado(i));
      el.addEventListener("change", () => marcarDescontoAlterado(i));
    });
  alvo.querySelectorAll("[data-salvar-desconto]").forEach((b) =>
    b.addEventListener("click", () => {
      const indice = Number(b.dataset.salvarDesconto);
      const atuais = Array.isArray(ajustes().descontosFolha) ? ajustes().descontosFolha : [];
      const descontosFolha = atuais.map((d, i) => i === indice ? lerDesconto(d, i) : d);
      estado.dados.ajustes = { ...estado.dados.ajustes, descontosFolha };
      salvar(); render();
    }));
  alvo.querySelectorAll("[data-cancelar-desconto]").forEach((b) =>
    b.addEventListener("click", () => {
      // Cancelar volta só este cartão ao salvo, sem gravar e sem
      // desfazer alteração ainda aberta em outro desconto.
      const indice = Number(b.dataset.cancelarDesconto);
      const d = (Array.isArray(ajustes().descontosFolha) ? ajustes().descontosFolha : [])[indice] || {};
      const cartao = alvo.querySelector(`[data-desconto-cartao="${indice}"]`);
      if (!cartao) return;
      document.getElementById(`desc-nome-${indice}`).value = d.nome || "";
      document.getElementById(`desc-tipo-${indice}`).value = d.tipo === "fixo" || d.tipo === "irrf" ? d.tipo : "percentual";
      document.getElementById(`desc-valor-${indice}`).value = d.tipo === "irrf"
        ? String(Math.max(0, Math.floor(Number(d.dependentes) || 0)))
        : d.tipo === "fixo"
        ? (Number.isFinite(d.valorCentavos) ? (d.valorCentavos / 100).toFixed(2).replace(".", ",") : "")
        : (Number.isFinite(d.percentual) ? String(d.percentual).replace(".", ",") : "");
      const simplificadoEl = document.getElementById(`desc-simplificado-${indice}`);
      if (simplificadoEl) simplificadoEl.checked = !!d.descontoSimplificado;
      const simplificado = cartao.querySelector(`[data-desconto-simplificado="${indice}"]`);
      if (simplificado) simplificado.hidden = d.tipo !== "irrf";
      const baseSel = document.getElementById(`desc-base-${indice}`);
      if (baseSel) baseSel.value = d.baseCalculo === "apos_primeiro" || d.baseCalculo === "saldo" ? "apos_primeiro" : "bruto";
      const base = cartao.querySelector(`[data-desconto-base="${indice}"]`);
      if (base) base.hidden = d.tipo === "fixo" || d.tipo === "irrf";
      document.getElementById(`desc-ativo-${indice}`).checked = d.ativo !== false;
      cartao.classList.remove("alterado");
      const estadoEl = cartao.querySelector(`[data-desconto-estado="${indice}"]`);
      if (estadoEl) estadoEl.textContent = "Salvo";
      document.getElementById(`desc-salvar-${indice}`)?.setAttribute("disabled", "");
      document.getElementById(`desc-cancelar-${indice}`)?.setAttribute("disabled", "");
    }));
  document.getElementById("desc-adicionar")?.addEventListener("click", () => {
    const atual = Array.isArray(ajustes().descontosFolha) ? ajustes().descontosFolha : [];
    estado.dados.ajustes = { ...estado.dados.ajustes, descontosFolha: [...atual,
      { id: "desconto-" + Date.now(), nome: "Novo desconto", tipo: "percentual", percentual: null, valorCentavos: null, ativo: true }] };
    salvar(); render();
  });
  alvo.querySelectorAll("[data-remover-desconto]").forEach((b) =>
    b.addEventListener("click", () => {
      const atual = Array.isArray(ajustes().descontosFolha) ? ajustes().descontosFolha : [];
      const indice = Number(b.dataset.removerDesconto);
      const nome = String(atual[indice]?.nome || "Desconto").trim() || "Desconto";
      if (!confirm(`Remover o desconto ${nome}?`)) return;
      estado.dados.ajustes = { ...estado.dados.ajustes,
        descontosFolha: atual.filter((_, i) => i !== indice) };
      salvar(); render();
    }));
  document.getElementById("btn-conferir-demo").addEventListener("click", () => {
    const digitadas = {};
    for (const chave of ["diurnaSemana", "diurnaFds", "noturnaSemana", "noturnaFds"]) {
      const texto = document.getElementById("demo-" + chave).value.trim().replace(",", ".");
      estado.demonstrativo[chave] = texto;
      const n = texto === "" ? 0 : Number(texto);
      if (!Number.isFinite(n) || n < 0) { aviso("Horas do demonstrativo: use número zero ou maior."); return; }
      digitadas[chave] = n;
    }
    const r = conferirDemonstrativo(
      estado.dados.originais, estado.dados.movimentacoes, a, estado.refValores, digitadas);
    const rotulos = { diurnaSemana: "Diurna, semana", diurnaFds: "Diurna, fim de semana",
      noturnaSemana: "Noturna, semana", noturnaFds: "Noturna, fim de semana" };
    document.getElementById("demo-resultado").innerHTML = r.valido === false
      ? `<div class="alerta vermelho">${esc((r.erros || []).join(" "))}</div>`
      : r.confere
      ? `<div class="alerta verde">Confere: as horas do demonstrativo batem com a escala, tolerância de ${r.toleranciaHoras}h.</div>`
      : `<div class="alerta vermelho">Não confere.</div>` +
        Object.entries(r.categorias).filter(([, c]) => c.diferencaHoras !== 0).map(([chave, c]) =>
          `<p>${rotulos[chave]}: demonstrativo ${c.digitado}h, escala ${c.esperado}h, diferença ${c.diferencaHoras > 0 ? "+" : ""}${c.diferencaHoras}h${c.diferencaValorCentavos !== null ? " (" + formatarReais(c.diferencaValorCentavos) + ")" : ""}.</p>`).join("") +
        (r.diferencaValorCentavos !== null
          ? `<p><b>Diferença total: ${formatarReais(r.diferencaValorCentavos)}</b></p>` : "");
  });
}

// ---------- ajustes ----------

function campoTaxa(id, rotulo, centavos) {
  const valor = centavos === null || centavos === undefined
    ? "" : (centavos / 100).toFixed(2).replace(".", ",");
  return `<label class="campo">${rotulo}
    <input type="text" inputmode="decimal" id="${id}" value="${valor}" placeholder="em branco">
  </label>`;
}
function numeroNaFaixaValor(bruto, min, max) {
  const n = Number(bruto);
  return bruto === "" || !Number.isFinite(n) || n < min || n > max ? null : Math.round(n);
}
function numeroNaFaixa(id, min, max, padrao) {
  const bruto = document.getElementById(id)?.value;
  const n = Number(bruto);
  if (bruto === "" || !Number.isFinite(n) || n < min || n > max) return { valor: padrao, valido: false };
  return { valor: Math.round(n), valido: true };
}
function lerTaxaValor(bruto, anterior = null) {
  let texto = String(bruto ?? "").trim().replace(/\s/g, "");
  if (!texto) return null;
  if (texto.includes(",")) texto = texto.replace(/\./g, "").replace(",", ".");
  const numero = Number(texto);
  return Number.isFinite(numero) && numero >= 0 ? Math.round(numero * 100) : anterior;
}
function lerTaxa(id, anterior = null) {
  let texto = document.getElementById(id).value.trim().replace(/\s/g, "");
  if (!texto) return null;
  if (texto.includes(",")) texto = texto.replace(/\./g, "").replace(",", ".");
  const numero = Number(texto);
  return Number.isFinite(numero) && numero >= 0 ? Math.round(numero * 100) : anterior;
}

function renderAjustes(alvo) {
  const a = ajustes();
  const cap = capitalPorUf(a.capitalUf);
  const ano = estado.anoFeriados || Number(hoje().slice(0, 4));
  const feriados = a.capitalUf ? feriadosDoAno(ano, a) : [];
  const nomeCamada = { nacional: "Nacional", estadual: "Estadual", municipal: "Municipal" };

  alvo.innerHTML = `
    <section class="cartao"><h2>Ajustes</h2></section>
    <details class="cartao secao" open><summary>Você e sua escala</summary>
      <label class="campo">Seu nome
        <input type="text" id="aj-nome" value="${esc(a.nome)}">
      </label>
      <label class="campo">Capital onde você trabalha
        <select id="aj-capital">${opcoesCapitais(a.capitalUf)}</select>
      </label>
      <div class="grade-campos">
        <label class="campo">Diurno começa ${campoHora("aj-inicio-diurno", a.inicioDiurno)}</label>
        <label class="campo">Diurno termina ${campoHora("aj-fim-diurno", a.fimDiurno)}</label>
        <label class="campo">Noturno começa ${campoHora("aj-inicio-noturno", a.inicioNoturno)}</label>
        <label class="campo">Noturno termina ${campoHora("aj-fim-noturno", a.fimNoturno)}</label>
      </div>
      <label class="campo">Limite de movimentações por mês
        <span class="ajuda">Troca e cedido contam. Extra não.</span>
        <input type="number" id="aj-limite" min="0" max="31" value="${a.limiteMovimentacoesMes}">
      </label>
      <div class="grade-campos">
        <label class="campo">Máximo de dias seguidos
          <input type="number" id="aj-max-seguidos" min="1" max="14" value="${a.maxDiasSeguidos}"></label>
        <label class="campo">Folga depois do máximo
          <input type="number" id="aj-folga-apos" min="0" max="14" value="${a.folgaAposMaximo}"></label>
      </div>
      <label class="campo">Calendário padrão ao abrir
        <select id="aj-visao-calendario">
          <option value="mes" ${a.visaoCalendario !== "linha_do_tempo" ? "selected" : ""}>Mês em grade</option>
          <option value="linha_do_tempo" ${a.visaoCalendario === "linha_do_tempo" ? "selected" : ""}>Lista</option>
        </select>
      </label>
      <label class="interruptor"><span class="interruptor-texto"><span>Projetar mês futuro sem escala</span><small>Trabalha 1, folga 2</small></span>
        <input type="checkbox" id="aj-projecao" ${a.projecaoLigada !== false ? "checked" : ""}></label>
    </details>

    <details class="cartao secao"><summary>Feriados ${cap ? "de " + esc(cap.capital) + " (" + cap.uf + ")" : ""}</summary>
      <label class="interruptor"><span class="interruptor-texto">Feriados nacionais</span>
        <input type="checkbox" id="aj-camada-nacional" ${a.feriadosCamadas.nacional ? "checked" : ""}></label>
      <label class="interruptor"><span class="interruptor-texto">Feriados estaduais</span>
        <input type="checkbox" id="aj-camada-estadual" ${a.feriadosCamadas.estadual ? "checked" : ""}></label>
      <label class="interruptor"><span class="interruptor-texto">Feriados municipais</span>
        <input type="checkbox" id="aj-camada-municipal" ${a.feriadosCamadas.municipal ? "checked" : ""}></label>
      <h3>Valor do feriado em dia de semana</h3>
      <label class="interruptor"><span class="interruptor-texto">Nacional paga como fim de semana</span>
        <input type="checkbox" id="aj-valor-nacional" ${a.feriadoNacionalComoFds ? "checked" : ""}></label>
      <label class="interruptor"><span class="interruptor-texto">Estadual paga como fim de semana</span>
        <input type="checkbox" id="aj-valor-estadual" ${a.feriadoEstadualComoFds ? "checked" : ""}></label>
      <label class="interruptor"><span class="interruptor-texto">Municipal paga como fim de semana</span>
        <input type="checkbox" id="aj-valor-municipal" ${a.feriadoMunicipalComoFds ? "checked" : ""}></label>
      ${a.capitalUf ? `
      <h3>Lista de ${ano}</h3><div class="linha-botoes"><button class="botao" id="feriado-ano-anterior" type="button">‹ ${ano - 1}</button><button class="botao" id="feriado-ano-seguinte" type="button">${ano + 1} ›</button></div>
      
      <div class="lista-feriados">
        ${feriados.map((f) => `
          <div class="feriado-linha ${f.oculto || !f.camadaLigada ? "oculto" : ""}">
            <span class="info"><strong>${f.data ? fmtDataCurta(f.data) : "inválido"}</strong> ${esc(f.nome)}</span>
            <span class="etiqueta">${nomeCamada[f.camada]}${f.personalizado ? " · seu" : ""}</span>
            ${f.personalizado
              ? `<button class="botao botao-pequeno" type="button" data-remover-feriado="${esc(f.data.slice(5))}|${encodeURIComponent(f.nome)}">Remover</button>`
              : `<button class="botao botao-pequeno" type="button" data-ocultar-feriado="${esc(f.chave)}">${f.oculto ? "Restaurar" : "Ocultar"}</button>`}
          </div>`).join("")}
      </div>
      <h3>Adicionar feriado</h3>
      <div class="grade-campos">
        <label class="campo">Dia e mês
          ${campoDiaMes("aj-novo-feriado-data")}</label>
        <label class="campo">Camada
          <select id="aj-novo-feriado-camada">
            <option value="municipal">Municipal</option>
            <option value="estadual">Estadual</option>
            <option value="nacional">Nacional</option>
          </select></label>
      </div>
      <label class="campo">Nome
        <input type="text" id="aj-novo-feriado-nome">
      </label>
      <button class="botao" id="aj-adicionar-feriado" type="button">Adicionar feriado</button>`
      : `<p class="suave">Escolha a capital.</p>`}
    </details>

    <section class="cartao">
      <h2>Previsão de valores</h2>
      <div class="grade-campos">
        ${campoTaxa("aj-taxa-diurna-semana", "Diurna, dia de semana (R$/h)", a.taxaDiurnaSemanaCentavos)}
        ${campoTaxa("aj-taxa-diurna-fds", "Diurna, fim de semana (R$/h)", a.taxaDiurnaFdsCentavos)}
        ${campoTaxa("aj-taxa-noturna-semana", "Noturna, dia de semana (R$/h)", a.taxaNoturnaSemanaCentavos)}
        ${campoTaxa("aj-taxa-noturna-fds", "Noturna, fim de semana (R$/h)", a.taxaNoturnaFdsCentavos)}
      </div>
      <div class="grade-campos">
        <label class="campo">Janela da folha começa no dia
          <input type="number" id="aj-janela-inicio" min="1" max="31" value="${a.janelaInicioDia}"></label>
        <label class="campo">e termina no dia
          <input type="number" id="aj-janela-fim" min="1" max="31" value="${a.janelaFimDia}"></label>
      </div>
      <p class="suave">Descontos da folha ficam em Valores.</p>
    </section>

    <details class="cartao secao"><summary>Backup</summary>
      <button class="botao" id="btn-exportar" type="button">Exportar arquivo de backup</button>
      <button class="botao" id="btn-importar" type="button">Importar backup</button>
      <input type="file" id="arquivo-importar" accept="application/json,.json" hidden>
      <button class="botao" id="btn-ics" type="button">Exportar calendário (.ics)</button>
      <h3>Google Drive</h3>
      ${driveConfigurado()
        ? `<p class="suave">Pasta "Meus Plantões" do seu Drive.</p>
           <label class="interruptor"><span class="interruptor-texto">Backup automático diário no meu Drive</span>
             <input type="checkbox" id="aj-backup-auto" ${a.backupAutomaticoDrive ? "checked" : ""}></label>
           ${a.ultimoBackupDrive ? `<p class="suave">Último backup no seu Drive: ${esc(formatarInstanteFortaleza(a.ultimoBackupDrive))} (Fortaleza)</p>` : ""}
           <button class="botao" id="btn-drive-conectar" type="button">
             ${driveConectado() ? "Drive conectado" : "Conectar meu Drive"}</button>
           ${driveConectado() && contaDrive() ? `<p class="suave">Conta do Drive: ${esc(contaDrive().email || contaDrive().nome || "")}</p>` : ""}
           <button class="botao principal" id="btn-drive-enviar" type="button">Enviar backup para o Drive</button>
           ${driveConectado() ? `<button class="botao" id="btn-drive-desconectar" type="button">Desconectar Drive</button>` : ""}`
        : `<p class="suave">Backup no Drive ainda não configurado neste endereço. Exportar arquivo funciona.</p>`}
    </details>

    <details class="cartao secao"><summary>Conta</summary>
      <p class="suave">Entrando como ${esc(estado.usuario?.email || "")} · versão ${versaoExibidaRegistrada(VERSAO)}</p>
      <button class="botao" id="btn-sair" type="button">Sair</button>
    </details>`;

  voltarCalendario(alvo);
  const campo = (id) => document.getElementById(id);
  let timer = null;
  const salvarAjustes = () => {
    clearTimeout(timer);
    const valores = Object.fromEntries([...alvo.querySelectorAll("input,select")].map((el) => [el.id, el.type === "checkbox" ? el.checked : el.value]));
    timer = setTimeout(() => {
      const campo = (id) => ({ value: valores[id] ?? "", checked: !!valores[id] });
      const lim = numeroNaFaixaValor(valores["aj-limite"], 0, 31), seg = numeroNaFaixaValor(valores["aj-max-seguidos"], 1, 14),
        fol = numeroNaFaixaValor(valores["aj-folga-apos"], 0, 14), ji = numeroNaFaixaValor(valores["aj-janela-inicio"], 1, 31),
        jf = numeroNaFaixaValor(valores["aj-janela-fim"], 1, 31);
      if ([lim, seg, fol, ji, jf].some((x) => x === null)) { aviso("Ajuste fora da faixa não foi salvo."); return; }
      estado.dados.ajustes = {
        ...estado.dados.ajustes,
        backupAutomaticoDrive: !!estado.dados.ajustes.backupAutomaticoDrive,
        ultimoBackupDrive: estado.dados.ajustes.ultimoBackupDrive || "",
        nome: campo("aj-nome").value.trim()
          || String(estado.perfil?.nome || "").trim(),
        capitalUf: campo("aj-capital").value,
        inicioDiurno: lerHoraBr(campo("aj-inicio-diurno").value, "07:00"),
        fimDiurno: lerHoraBr(campo("aj-fim-diurno").value, "19:00"),
        inicioNoturno: lerHoraBr(campo("aj-inicio-noturno").value, "19:00"),
        fimNoturno: lerHoraBr(campo("aj-fim-noturno").value, "07:00"),
        limiteMovimentacoesMes: lim,
        maxDiasSeguidos: seg,
        folgaAposMaximo: fol,
        feriadosCamadas: {
          nacional: campo("aj-camada-nacional").checked,
          estadual: campo("aj-camada-estadual").checked,
          municipal: campo("aj-camada-municipal").checked,
        },
        feriadoNacionalComoFds: campo("aj-valor-nacional").checked,
        feriadoEstadualComoFds: campo("aj-valor-estadual").checked,
        feriadoMunicipalComoFds: campo("aj-valor-municipal").checked,
        taxaDiurnaSemanaCentavos: lerTaxaValor(valores["aj-taxa-diurna-semana"], a.taxaDiurnaSemanaCentavos),
        taxaDiurnaFdsCentavos: lerTaxaValor(valores["aj-taxa-diurna-fds"], a.taxaDiurnaFdsCentavos),
        taxaNoturnaSemanaCentavos: lerTaxaValor(valores["aj-taxa-noturna-semana"], a.taxaNoturnaSemanaCentavos),
        taxaNoturnaFdsCentavos: lerTaxaValor(valores["aj-taxa-noturna-fds"], a.taxaNoturnaFdsCentavos),
        janelaInicioDia: ji,
        janelaFimDia: jf,
        projecaoLigada: campo("aj-projecao").checked,
        visaoCalendario: campo("aj-visao-calendario").value === "linha_do_tempo" ? "linha_do_tempo" : "mes",
      };
      salvar();
      const nomeAjustes = estado.dados.ajustes.nome;
      if (nomeAjustes && nomeAjustes !== estado.perfil?.nome) {
        salvarNomeConfirmado(nomeAjustes).catch(() => {});
      }
    }, 500);
  };
  alvo.querySelectorAll("input, select").forEach((el) => {
    if (el.id.startsWith("aj-novo-feriado") || el.type === "file" || el.id === "aj-backup-auto") return;
    el.addEventListener("change", () => {
      salvarAjustes();
      if (el.id === "aj-capital" || el.id.startsWith("aj-camada")) {
        setTimeout(render, 600);
      }
    });
  });

  alvo.querySelectorAll("[data-ocultar-feriado]").forEach((b) =>
    b.addEventListener("click", () => {
      const chave = b.dataset.ocultarFeriado;
      const ocultos = new Set(ajustes().feriadosOcultos);
      if (ocultos.has(chave)) ocultos.delete(chave); else ocultos.add(chave);
      estado.dados.ajustes = { ...estado.dados.ajustes, feriadosOcultos: [...ocultos] };
      salvar(); render();
    }));
  alvo.querySelectorAll("[data-remover-feriado]").forEach((b) =>
    b.addEventListener("click", () => {
      const [mesDia, nomeCodificado] = b.dataset.removerFeriado.split("|");
      const nome = decodeURIComponent(nomeCodificado);
      estado.dados.ajustes = {
        ...estado.dados.ajustes,
        feriadosPersonalizados: ajustes().feriadosPersonalizados
          .filter((f) => !(f.mesDia === mesDia && f.nome === nome)),
      };
      salvar(); render();
    }));
  campo("feriado-ano-anterior")?.addEventListener("click", () => { estado.anoFeriados = ano - 1; render(); });
  campo("feriado-ano-seguinte")?.addEventListener("click", () => { estado.anoFeriados = ano + 1; render(); });
  const btnAdicionar = campo("aj-adicionar-feriado");
  if (btnAdicionar) btnAdicionar.addEventListener("click", () => {
    const texto = campo("aj-novo-feriado-data").value.trim();
    const nome = campo("aj-novo-feriado-nome").value.trim();
    const m = texto.match(/^(\d{1,2})\/(\d{1,2})$/) || texto.match(/^(\d{2})(\d{2})$/);
    const dia = Number(m?.[1]), mesNum = Number(m?.[2]);
    const diasMes = [31,29,31,30,31,30,31,31,30,31,30,31];
    if (!m || !nome || mesNum < 1 || mesNum > 12 || dia < 1 || dia > diasMes[mesNum - 1]) { aviso("Informe uma data real dia/mês (ex.: 15/08) e o nome do feriado."); return; }
    const mesDia = `${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    const validacao = validarFeriadoPersonalizado({ mesDia, nome, camada: campo("aj-novo-feriado-camada").value }, ajustes().feriadosPersonalizados);
    if (!validacao.valido) { aviso(validacao.erros.join(" ")); return; }
    estado.dados.ajustes = {
      ...estado.dados.ajustes,
      feriadosPersonalizados: [
        ...ajustes().feriadosPersonalizados,
        { mesDia, nome, camada: campo("aj-novo-feriado-camada").value },
      ],
    };
    salvar(); render(); aviso("Feriado adicionado.");
  });

  campo("btn-exportar").addEventListener("click", exportarArquivo);
  campo("btn-ics").addEventListener("click", exportarIcs);
  const backupAuto = campo("aj-backup-auto");
  if (backupAuto) backupAuto.addEventListener("change", async () => {
    estado.dados.ajustes = { ...estado.dados.ajustes, backupAutomaticoDrive: backupAuto.checked };
    auditar("backup-automatico", backupAuto.checked ? "ligado" : "desligado", { antes: { backupAutomaticoDrive: !backupAuto.checked }, depois: { backupAutomaticoDrive: backupAuto.checked }, origem: "ajustes" });
    salvar();
    if (backupAuto.checked && !driveConectado() && !estado.modoVerComo) {
      try { await conectarDrive(); tentarBackupAutomatico(); }
      catch (e) { aviso(e.message); }
    }
    render();
  });
  ligarImportacao("btn-importar", "arquivo-importar");
  const btnDriveConectar = campo("btn-drive-conectar");
  if (btnDriveConectar) btnDriveConectar.addEventListener("click", async () => {
    if (estado.modoVerComo) { aviso("Drive simulado: nada foi conectado."); return; }
    try { await conectarDrive(); render(); aviso("Drive conectado."); }
    catch (e) { aviso(e.message); }
  });
  campo("btn-drive-desconectar")?.addEventListener("click", async () => { if (estado.modoVerComo) { aviso("Drive simulado: nada foi desconectado."); return; } await desconectarDrive(); render(); aviso("Drive desconectado."); });
  const btnDriveEnviar = campo("btn-drive-enviar");
  if (btnDriveEnviar) btnDriveEnviar.addEventListener("click", async () => {
    if (estado.modoVerComo) { aviso("Backup simulado: nada foi enviado."); return; }
    try {
      btnDriveEnviar.disabled = true;
      btnDriveEnviar.textContent = "Enviando…";
      const backup = gerarBackup(estado.dados, VERSAO, new Date().toISOString());
      await enviarBackupDrive(backup, nomeArquivoBackup(new Date()));
      estado.dados.ajustes = { ...estado.dados.ajustes, ultimoBackupDrive: new Date().toISOString() };
      salvar();
      aviso("Backup enviado para o seu Drive.");
      render();
    } catch (e) {
      aviso(e.message);
      render();
    }
  });
  campo("btn-sair").addEventListener("click", sair);
}


// ---------- administração ----------
// Cadastro e aprovação: lista de espera, convites e status das
// contas. Desde a fase 1 do desenho D38, o administrador geral também
// abre a agenda de cada usuário em simulação fiel completa, inclusive Valores reais só neste modo do administrador; as
// regras do servidor permitem essa leitura e negam qualquer escrita
// dele no documento de outra pessoa.


// Abre a agenda de uma pessoa em simulação fiel completa, inclusive
// Valores reais como ela vê, só neste modo do administrador (D74):
// mesma tela e funções, tudo numa cópia em memória com valores da hora e
// janela da folha. Nada persiste: salvar responde como se salvasse
// sem gravar, exportação, feedback e Drive são simulados e sair
// descarta a cópia inteira.
async function abrirAgendaUsuario(perfil) {
  if (!estado.ehAdmin) return;
  const { fsMod, db } = estado.fb;
  estado.ultimoBackupVerComo = await carregarUltimoBackup(perfil.id);
  const snap = await fsMod.getDoc(fsMod.doc(db, "users", perfil.id));
  const bruto = snap.exists() ? snap.data() : null;
  const ajustesCompletos = { ...(bruto?.ajustes || {}) };
  const copia = JSON.parse(JSON.stringify({
    primeiroUsoFeito: true,
    originais: bruto?.originais || [],
    movimentacoes: bruto?.movimentacoes || [],
    ajustes: { ...ajustesCompletos, nome: ajustesCompletos.nome || perfil.nome || "" },
    auditoria: bruto?.auditoria || [],
  }));
  estado.modoVerComo = estado.agendaUsuario = {
    perfil: { ...perfil }, mes: mesDe(hoje()),
    dadosAdmin: estado.dados, mesAdmin: estado.mes,
  };
  estado.dados = copia;
  estado.mes = mesDe(hoje());
  estado.aba = "calendario";
  estado.lancandoEscala = false;
  render();
  window.scrollTo(0, 0);
}
function calendarioPadraoAdmin() {
  try { return localStorage.getItem("calendario-padrao-admin") || ""; } catch { return ""; }
}
// Calendário padrão selecionável: o administrador escolhe de quem é a
// agenda que abre direto ao entrar, neste aparelho. Sem apagar conta
// nem agenda de ninguém; voltar leva à Administração.
async function abrirCalendarioPadraoSeHouver(forcar = false) {
  if (!estado.ehAdmin || (estado.calendarioPadraoAberto && !forcar)) return false;
  const uid = calendarioPadraoAdmin();
  if (!uid || uid === estado.usuario?.uid) return false;
  try {
    const { fsMod, db } = estado.fb;
    const snap = await fsMod.getDoc(fsMod.doc(db, "profiles", uid));
    if (!snap.exists()) return false;
    await abrirAgendaUsuario({ id: uid, ...snap.data() });
    estado.calendarioPadraoAberto = true;
    return true;
  } catch { return false; /* sem acesso agora: fica na tela normal */ }
}

async function renderAdministracao(alvo) {
  if (!estado.fb) {
    alvo.innerHTML = `<section class="cartao"><h2>Administração</h2>
      <p class="suave">Sem conexão agora. A agenda guardada neste aparelho continua aberta no calendário; a Administração volta quando a internet voltar.</p></section>`;
    return;
  }
  alvo.innerHTML = `<section class="cartao"><h2>Administração</h2>
    <p class="suave">Carregando cadastros…</p></section>`;
  const { fsMod, db } = estado.fb;
  let espera = [], perfis = [], convites = [], codigos = [], feedbacks = [], backups = {}, erroFeedback = "";
  try {
    const [sEspera, sPerfis, sConvites, sCodigos] = await Promise.all([
      fsMod.getDocs(fsMod.collection(db, "waitlist")),
      fsMod.getDocs(fsMod.collection(db, "profiles")),
      fsMod.getDocs(fsMod.collection(db, "invites")),
      fsMod.getDocs(fsMod.collection(db, "inviteCodes")),
    ]);
    espera = sEspera.docs.map((d) => ({ id: d.id, ...d.data() }));
    perfis = sPerfis.docs.map((d) => ({ id: d.id, ...d.data() }));
    convites = sConvites.docs.map((d) => ({ id: d.id, ...d.data() }));
    codigos = sCodigos.docs.map((d) => ({ id: d.id, ...d.data() }));
    try {
      const sBackups = await fsMod.getDocs(fsMod.collection(db, "backups"));
      backups = Object.fromEntries(sBackups.docs.map((d) => [d.id, d.data()]));
    } catch { backups = {}; }
    try {
      const sFeedback = await fsMod.getDocs(fsMod.collection(db, "feedback"));
      feedbacks = sFeedback.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));
    } catch (e) { feedbacks = []; erroFeedback = mensagemErro(e); }
  } catch (e) {
    alvo.innerHTML = `<section class="cartao"><h2>Administração</h2>
      <p class="erro">${esc(mensagemErro(e))}</p></section>`;
    return;
  }
  const busca = estado.buscaAdmin.trim().toLowerCase();
  const casaBusca = (texto) => !busca || String(texto || "").toLowerCase().includes(busca);
  const aguardando = espera.filter((w) => w.status === "aguardando" && casaBusca(`${w.nome || ""} ${w.email}`));
  const codigosFiltrados = codigos.filter((c) => casaBusca(`${c.email} ${c.id}`));
  const convitesFiltrados = convites.filter((c) => casaBusca(c.email));
  const feedbacksFiltrados = feedbacks.filter((f) => casaBusca(`${f.nome || ""} ${f.email || ""} ${f.texto || ""}`));
  const perfisFiltrados = perfis.filter((x) => casaBusca(`${x.nome || ""} ${x.email}`))
    .sort((x, y) => String(x.nome || x.email).localeCompare(String(y.nome || y.email)));
  const padraoUid = calendarioPadraoAdmin();
  const mais = (chave, total) => botaoMostrarMais({ atributos: `data-mostrar-mais="${chave}"`, mostrar: total > estado.limiteAdmin[chave] });
  const abaAdmin = estado.abaAdmin;
  const rotuloStatus = { pending: "aguardando aprovação", approved: "aprovada", disabled: "desativada" };

  alvo.innerHTML = `
    <section class="cartao"><h2>Administração</h2>
      <div class="abas" role="tablist" aria-label="Administração">
        ${[["contas", "Contas"], ["espera", `Espera${aguardando.length ? " (" + aguardando.length + ")" : ""}`], ["convites", "Convites"], ["feedback", "Feedback"]].map(([id, rotulo]) =>
          `<button type="button" role="tab" data-aba-admin="${id}" aria-selected="${abaAdmin === id}" class="${abaAdmin === id ? "ativa" : ""}">${rotulo}</button>`).join("")}
      </div>
      ${campoBusca({ id: "admin-busca", rotulo: "Buscar", placeholder: "Nome, e-mail ou texto", texto: estado.buscaAdmin })}
      </section>
    <section class="cartao" ${abaAdmin === "espera" ? "" : "hidden"}>
      <h2>Lista de espera</h2>
      ${aguardando.length ? aguardando.slice(0, estado.limiteAdmin.espera).map((w) => `
        <div class="feriado-linha">
          <span class="info"><strong>${esc(w.nome || "Sem nome")}</strong><br>
            <span class="suave">${esc(w.email)}</span></span>
          <button class="botao botao-pequeno" type="button" data-aprovar-espera="${esc(w.email)}">Aprovar</button>
          <button class="botao botao-pequeno perigo" type="button" data-recusar-espera="${esc(w.email)}">Recusar</button>
        </div>`).join("")
        : `<p class="suave">${busca ? "Ninguém aguardando com essa busca." : "Ninguém aguardando."}</p>`}${mais("espera", aguardando.length)}
    </section>

    <section class="cartao" ${abaAdmin === "convites" ? "" : "hidden"}>
      <h2>Convidar com código</h2>
      <label class="campo">E-mail da pessoa
        <input type="email" id="admin-convite-email" autocomplete="off">
      </label>
      <button class="botao principal" id="admin-convidar" type="button">Gerar código de convite</button>
      ${estado.ultimoCodigoGerado ? `<p>Código para <strong>${esc(estado.ultimoCodigoGerado.email)}</strong>:</p>
        <p class="codigo-convite">${esc(formatarCodigo(estado.ultimoCodigoGerado.codigo))}</p>
        <p class="suave">Passe esse código para a pessoa. Ela digita em “Tenho convite” ao criar a conta, com esse mesmo e-mail.</p>` : ""}
      ${codigosFiltrados.length ? `<h3>Códigos de convite</h3>` + codigosFiltrados.slice(0, estado.limiteAdmin.convites).map((c) => `
        <div class="feriado-linha">
          <span class="info"><strong>${esc(formatarCodigo(c.id))}</strong><br>
            <span class="suave">${esc(c.email)} · ${c.status === "usado" ? "usado" : "ativo"}</span></span>
          <button class="botao botao-pequeno perigo" type="button" data-remover-codigo="${esc(c.id)}">Remover</button>
        </div>`).join("") : ""}
      ${!codigosFiltrados.length && !convitesFiltrados.length ? `<p class="suave">${busca ? "Nenhum convite com essa busca." : "Nenhum convite ativo ainda. Gere um código acima para convidar."}</p>` : ""}
      ${convitesFiltrados.length ? `<h3>Convite por e-mail, sem código</h3>` + convitesFiltrados.slice(0, estado.limiteAdmin.convites).map((c) => `
        <div class="feriado-linha">
          <span class="info">${esc(c.email)}</span>
          <button class="botao botao-pequeno perigo" type="button" data-remover-convite="${esc(c.email)}">Remover</button>
        </div>`).join("") : ""}${mais("convites", codigosFiltrados.length + convitesFiltrados.length)}
    </section>

    <section class="cartao" ${abaAdmin === "feedback" ? "" : "hidden"}>
      <h2>Feedback</h2>
      ${erroFeedback ? `<p class="erro">Não foi possível ler o feedback: ${esc(erroFeedback)}</p>` : ""}
      ${feedbacksFiltrados.length ? feedbacksFiltrados.slice(0, estado.limiteAdmin.feedback).map((f) => `
        <div class="feriado-linha">
          <span class="info"><strong>${esc(f.nome || "Sem nome")}</strong><br>
            <span class="suave">${esc(f.email || "")} · ${esc(formatarInstanteFortaleza(f.criadoEm))} (Fortaleza)</span><br>
            ${esc(f.texto || "")}
            ${imagemFeedbackValida(f.imagem) ? `<br><img class="feedback-imagem-admin" src="${f.imagem}" alt="Imagem anexada ao feedback de ${esc(f.nome || "pessoa usuária")}" loading="lazy"><br><span class="suave">${esc(f.imagemNome || "imagem.jpg")} · ${esc(formatarTamanho(Number(f.imagemTamanho) || 0))}</span>` : ""}</span>
          ${f.status === "lido" ? `<span class="etiqueta">lido</span>` : `<button class="botao botao-pequeno" type="button" data-ler-feedback="${esc(f.id)}">Marcar lido</button>`}
          <button class="botao botao-pequeno perigo" type="button" data-remover-feedback="${esc(f.id)}">Remover</button>
        </div>`).join("") : `<p class="suave">${busca ? "Nenhum feedback com essa busca." : "Nenhum feedback ainda."}</p>`}${mais("feedback", feedbacksFiltrados.length)}
    </section>

    <section class="cartao" ${abaAdmin === "contas" ? "" : "hidden"}>
      <h2>Contas</h2>
        
      ${perfisFiltrados.length ? perfisFiltrados.slice(0, estado.limiteAdmin.contas).map((perfil) => `
        <div class="feriado-linha">
          <span class="info"><strong>${esc(perfil.nome || "Sem nome")}</strong>
            ${perfil.role === "admin" ? `<span class="etiqueta">administrador</span>` : ""}<br>
            <span class="suave">${esc(perfil.email)} · ${rotuloStatus[perfil.status] || esc(perfil.status)}<br>${esc(presencaUsuario(perfil).texto)}<br>${esc(textoUltimoBackup(backups[perfil.id]))}</span></span>
          <button class="botao botao-pequeno" type="button" data-ver-agenda="${esc(perfil.id)}">Ver como usuário</button>
          ${perfil.id === padraoUid ? `<span class="etiqueta">calendário padrão</span>` : ""}
          <button class="botao botao-pequeno" type="button" data-calendario-padrao="${esc(perfil.id)}">${perfil.id === padraoUid ? "Tirar padrão" : "Definir padrão"}</button>
          ${perfil.id === estado.usuario.uid ? `<span class="etiqueta">você</span>`
            : perfil.status === "approved"
              ? `<button class="botao botao-pequeno perigo" type="button" data-desativar="${esc(perfil.id)}">Desativar</button>`
              : perfil.status === "disabled"
                ? `<button class="botao botao-pequeno" type="button" data-reativar="${esc(perfil.id)}">Reativar</button>`
                : `<button class="botao botao-pequeno" type="button" data-aprovar-perfil="${esc(perfil.id)}">Aprovar</button>
                   <button class="botao botao-pequeno perigo" type="button" data-recusar-perfil="${esc(perfil.id)}">Recusar</button>`}
        </div>`).join("")
        : `<p class="suave">${busca ? "Nenhuma conta com essa busca." : "Nenhuma conta ainda."}</p>`}${mais("contas", perfisFiltrados.length)}
    </section>`;

  const agora = () => new Date().toISOString();
  const recarregar = () => render();
  // Gera o código de convite ligado ao e-mail. Não cria convite só por
  // e-mail: sem o código, a pessoa não entra.
  const gerarConvite = async (email) => {
    const codigo = gerarCodigoConvite();
    await fsMod.setDoc(fsMod.doc(db, "inviteCodes", codigo), {
      email, codigo, criadoEm: agora(),
      criadoPor: estado.usuario.email, status: "ativo",
    });
    estado.ultimoCodigoGerado = { email, codigo };
    return codigo;
  };
  const aprovarEmail = async (email) => {
    const perfil = perfis.find((x) => x.email === email);
    if (perfil && perfil.status === "disabled") {
      if (!confirm(`A conta de ${email} está desativada. Reativar e aprovar?`)) throw new Error("Aprovação cancelada.");
      await fsMod.updateDoc(fsMod.doc(db, "profiles", perfil.id), { status: "approved" });
    } else if (perfil && perfil.status === "pending") {
      await fsMod.updateDoc(fsMod.doc(db, "profiles", perfil.id),
        { status: "approved" });
    } else if (!perfil) {
      await gerarConvite(email);
    }
  };

  voltarCalendario(alvo);
  alvo.querySelectorAll("[data-aprovar-espera]").forEach((b) =>
    b.addEventListener("click", async () => {
      if (!confirm(`Aprovar a entrada de ${b.dataset.aprovarEspera}?`)) return;
      try {
        await aprovarEmail(b.dataset.aprovarEspera);
        await fsMod.updateDoc(fsMod.doc(db, "waitlist", b.dataset.aprovarEspera),
          { status: "aprovado" });
        aviso("Entrada aprovada.");
        recarregar();
      } catch (e) { aviso(mensagemErro(e)); }
    }));
  alvo.querySelectorAll("[data-recusar-espera]").forEach((b) =>
    b.addEventListener("click", async () => {
      if (!confirm(`Recusar o pedido de ${b.dataset.recusarEspera}?`)) return;
      try {
        await fsMod.updateDoc(fsMod.doc(db, "waitlist", b.dataset.recusarEspera),
          { status: "recusado" });
        aviso("Pedido recusado.");
        recarregar();
      } catch (e) { aviso(mensagemErro(e)); }
    }));
  document.getElementById("admin-convidar")?.addEventListener("click", async () => {
    const email = document.getElementById("admin-convite-email").value.trim().toLowerCase();
    if (!email || !email.includes("@")) { aviso("Escreva um e-mail válido."); return; }
    try {
      await gerarConvite(email);
      aviso("Código de convite gerado para " + email + ".");
      recarregar();
    } catch (e) { aviso(mensagemErro(e)); }
  });
  alvo.querySelectorAll("[data-remover-codigo]").forEach((b) =>
    b.addEventListener("click", async () => {
      if (!confirm("Remover este código de convite?")) return;
      try {
        await fsMod.deleteDoc(fsMod.doc(db, "inviteCodes", b.dataset.removerCodigo));
        if (estado.ultimoCodigoGerado?.codigo === b.dataset.removerCodigo) {
          estado.ultimoCodigoGerado = null;
        }
        aviso("Código removido.");
        recarregar();
      } catch (e) { aviso(mensagemErro(e)); }
    }));
  alvo.querySelectorAll("[data-remover-convite]").forEach((b) =>
    b.addEventListener("click", async () => {
      if (!confirm(`Remover o convite de ${b.dataset.removerConvite}?`)) return;
      try {
        await fsMod.deleteDoc(fsMod.doc(db, "invites", b.dataset.removerConvite));
        aviso("Convite removido.");
        recarregar();
      } catch (e) { aviso(mensagemErro(e)); }
    }));
  const mudarStatus = (seletor, status, mensagem, confirmar) => {
    alvo.querySelectorAll(seletor).forEach((b) =>
      b.addEventListener("click", async () => {
        const uid = b.dataset.desativar || b.dataset.reativar || b.dataset.aprovarPerfil || b.dataset.recusarPerfil;
        const pessoa = perfis.find((x) => x.id === uid);
        if (confirmar && !confirm(confirmar(pessoa?.email || uid))) return;
        try {
          await fsMod.updateDoc(fsMod.doc(db, "profiles", uid),
            { status });
          aviso(mensagem);
          recarregar();
        } catch (e) { aviso(mensagemErro(e)); }
      }));
  };
  alvo.querySelectorAll("[data-remover-feedback]").forEach((b) =>
    b.addEventListener("click", async () => {
      if (!confirm("Remover este feedback?")) return;
      try {
        await fsMod.deleteDoc(fsMod.doc(db, "feedback", b.dataset.removerFeedback));
        aviso("Feedback removido.");
        recarregar();
      } catch (e) { aviso(mensagemErro(e)); }
    }));
  document.getElementById("admin-busca")?.addEventListener("input", (e) => {
    estado.buscaAdmin = e.target.value;
    estado.limiteAdmin = { contas: 10, espera: 10, convites: 10, feedback: 10 };
    render();
    const campoBusca = document.getElementById("admin-busca");
    campoBusca?.focus();
    campoBusca?.setSelectionRange(campoBusca.value.length, campoBusca.value.length);
  });
  alvo.querySelectorAll("[data-aba-admin]").forEach((b) =>
    b.addEventListener("click", () => { estado.abaAdmin = b.dataset.abaAdmin; render(); }));
  alvo.querySelectorAll("[data-mostrar-mais]").forEach((b) =>
    b.addEventListener("click", () => { estado.limiteAdmin[b.dataset.mostrarMais] += 10; render(); }));
  alvo.querySelectorAll("[data-calendario-padrao]").forEach((b) =>
    b.addEventListener("click", () => {
      try {
        if (calendarioPadraoAdmin() === b.dataset.calendarioPadrao) localStorage.removeItem("calendario-padrao-admin");
        else localStorage.setItem("calendario-padrao-admin", b.dataset.calendarioPadrao);
      } catch { aviso("Não foi possível guardar neste aparelho."); return; }
      aviso(calendarioPadraoAdmin() ? "Calendário padrão definido neste aparelho." : "Calendário padrão removido.");
      render();
    }));
  alvo.querySelectorAll("[data-ler-feedback]").forEach((b) => b.addEventListener("click", async () => {
    try { await fsMod.updateDoc(fsMod.doc(db, "feedback", b.dataset.lerFeedback), { status: "lido" }); recarregar(); }
    catch (e) { aviso(mensagemErro(e)); }
  }));
  alvo.querySelectorAll("[data-ver-agenda]").forEach((b) =>
    b.addEventListener("click", async () => {
      const perfil = perfis.find((x) => x.id === b.dataset.verAgenda);
      if (!perfil) return;
      b.disabled = true;
      try { await abrirAgendaUsuario(perfil); }
      catch (e) { b.disabled = false; aviso(mensagemErro(e)); }
    }));
  mudarStatus("[data-desativar]", "disabled", "Conta desativada.",
    (email) => `Desativar a conta de ${email}? Ela perde o acesso na hora.`);
  mudarStatus("[data-reativar]", "approved", "Conta reativada.",
    (email) => `Reativar a conta de ${email}?`);
  mudarStatus("[data-aprovar-perfil]", "approved", "Conta aprovada.",
    (email) => `Aprovar a conta de ${email}? Ela passa a entrar com esse e-mail.`);
  // Recusar conta pendente, por exemplo pedido com e-mail errado:
  // fica desativada, sem acesso, e pode ser reativada depois.
  mudarStatus("[data-recusar-perfil]", "disabled", "Conta recusada.",
    (email) => `Recusar a conta de ${email}? Ela não entra com esse e-mail. Dá para reativar depois, se mudar de ideia.`);
}


// Modo ver como usuário (administrador): simulação fiel completa,
// mesma tela e funções da usuária numa cópia em memória, inclusive
// Valores reais com valores da hora e janela da folha, só neste modo (D74).
// Nenhuma escrita sai daqui e sair descarta a simulação inteira; as
// regras do servidor também negam escrita em documento alheio.
function sairModoVerComo() {
  const visao = estado.modoVerComo;
  estado.dados = visao?.dadosAdmin || estado.dados;
  if (visao?.mesAdmin) estado.mes = visao.mesAdmin;
  estado.modoVerComo = null; estado.agendaUsuario = null;
  estado.lancandoEscala = false; estado.editandoNome = false;
  estado.aba = "administracao"; render(); window.scrollTo(0, 0);
  aviso("Simulação encerrada: nada foi salvo.");
}
function historicoAdminHtml(dados) {
  if (!dados.movimentacoes.length) return "";
  const filtradasHist = buscarHistorico(dados.movimentacoes, estado.buscaHistoricoAdmin);
  const historico = gruposHistoricoLimitados(filtradasHist, estado.limiteHistoricoAdmin || HISTORICO_POR_PAGINA);
  const visiveisHist = historico.reduce((n, g) => n + g.movimentacoes.length, 0);
  return `<section class="cartao"><details class="historico secao" id="secao-historico-admin" ${estado.historicoAdminAberto || estado.buscaHistoricoAdmin ? "open" : ""}><summary>Histórico de movimentações</summary>
    ${campoBusca({ id: "busca-historico-admin", rotulo: "Buscar no histórico", placeholder: "colega, data, extra, troca, cedido…", texto: estado.buscaHistoricoAdmin })}
    ${historico.length ? historico.map((g) => `
    <div class="historico-dia"><b>${dataClara(g.data)}</b>
    ${g.movimentacoes.map((m) => cartaoMovHistorico(m)).join("")}
    ${botaoMaisHistoricoDia(g,true)}
    </div>`).join("") : `<p class="suave">Nada nesta busca.</p>`}
    ${botaoMostrarMais({ id: "btn-mais-historico-admin", mostrar: filtradasHist.length > visiveisHist })}
  </details></section>`;
}
function ligarHistoricoAdmin() {
  document.getElementById("secao-historico-admin")?.addEventListener("toggle", (e) => { estado.historicoAdminAberto = e.currentTarget.open; });
  const busca = document.getElementById("busca-historico-admin");
  if (busca) busca.addEventListener("input", () => { estado.buscaHistoricoAdmin = busca.value; estado.limiteHistoricoAdmin = HISTORICO_POR_PAGINA; estado.historicoAdminAberto = true; const pos = busca.selectionStart; const y = window.scrollY; render(); refocarSemRolar("busca-historico-admin", pos, y); });
  const mais = document.getElementById("btn-mais-historico-admin");
  if (mais) mais.addEventListener("click", () => mostrarMaisHistorico(true));
  document.querySelectorAll("#btn-mais-historico-dia-admin").forEach((b) => b.addEventListener("click", () => mostrarMaisHistorico(true)));
}
function renderAgendaUsuario(alvo) { renderCalendario(alvo); }

// ---------- backup: exportar e importar ----------

function exportarArquivo() {
  if (estado.modoVerComo) { aviso("Exportação simulada: nenhum arquivo foi gerado."); return; }
  const backup = gerarBackup(estado.dados, VERSAO, new Date().toISOString());
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivoBackup(new Date());
  a.click();
  URL.revokeObjectURL(url);
  aviso("Backup exportado.");
}

function ligarImportacao(idBotao, idArquivo) {
  const botao = document.getElementById(idBotao);
  const arquivo = document.getElementById(idArquivo);
  if (!botao || !arquivo) return;
  botao.addEventListener("click", () => arquivo.click());
  arquivo.addEventListener("change", async () => {
    const file = arquivo.files[0];
    arquivo.value = "";
    if (!file) return;
    try {
      const texto = await file.text();
      const { dados, previa } = lerBackup(JSON.parse(texto));
      abrirPreviaImportacao(dados, previa);
    } catch (e) {
      aviso(e.message || "Não foi possível ler este arquivo.");
    }
  });
}

function abrirPreviaImportacao(dados, previa) {
  const atuais = estado.dados.originais.length + estado.dados.movimentacoes.length;
  const cap = capitalPorUf(previa.capitalUf);
  abrirFolha(`
    <h2 id="folha-titulo">Conferir antes de importar</h2>
    <p>Arquivo reconhecido como <strong>${esc(previa.origem)}</strong>.</p>
    <div class="resumo">
      <div class="item"><span class="valor">${previa.originais}</span><span class="nome">plantões originais</span></div>
      <div class="item"><span class="valor">${previa.movimentacoesAtivas}</span><span class="nome">movimentações</span></div>
      <div class="item"><span class="valor">${previa.movimentacoesDesfeitas}</span><span class="nome">desfeitas</span></div>
    </div>
    ${previa.periodo
      ? `<p>Período: <strong>${fmtData(previa.periodo.inicio)}</strong> a <strong>${fmtData(previa.periodo.fim)}</strong>.</p>`
      : `<p>Sem plantões no arquivo.</p>`}
    <p class="suave">Auditoria no arquivo: ${previa.auditoria ?? 0} evento(s)${previa.nome ? " · nome " + esc(previa.nome) : ""}.</p>
    ${previa.auditoriaVazia && (estado.dados.auditoria || []).length ? `<div class="alerta amarelo">Arquivo sem auditoria: a auditoria atual será mantida.</div>` : ""}
    <p class="suave">Capital dos ajustes: ${cap ? esc(cap.capital) + " (" + cap.uf + ")" : "não informada"}.
    Valores da hora: ${previa.temTaxas ? "preenchidas no arquivo" : "em branco"}.</p>
    ${atuais > 0
      ? `<div class="alerta vermelho">Isto substitui os dados atuais desta conta
         (${estado.dados.originais.length} originais e ${estado.dados.movimentacoes.length} movimentações).
         Exporte um backup antes se quiser guardar o estado de agora.</div>` : ""}
    <button class="botao principal" id="confirmar-importar" type="button">Importar e substituir</button>`);
  document.getElementById("confirmar-importar").addEventListener("click", () => {
    estado.dados = {
      primeiroUsoFeito: true,
      originais: dados.originais,
      movimentacoes: dados.movimentacoes,
      ajustes: { ...AJUSTES_PADRAO, ...dados.ajustes },
      auditoria: (dados.auditoria && dados.auditoria.length) ? dados.auditoria : (estado.dados.auditoria || []),
    };
    auditar("importacao", previa.origem, { antes: previa, depois: { originais: dados.originais.length, movimentacoes: dados.movimentacoes.length, auditoria: (dados.auditoria || []).length }, origem: "importacao" });
    salvar();
    fecharFolha();
    estado.tela = "principal";
    estado.aba = "calendario";
    render();
    aviso("Backup importado.");
  });
}

// ---------- início ----------

function render() {
  atualizarPerfilTopo();
  if (estado.tela === "config") telaConfigPendente();
  else if (estado.tela === "entrar") telaEntrar();
  else if (estado.tela === "verificar-email") telaVerificarEmail();
  else if (estado.tela === "sem-convite") telaSemConvite();
  else if (estado.tela === "completar-nome") telaCompletarNome();
  else if (estado.tela === "desativada") telaDesativada();
  else if (estado.tela === "primeiro-uso") telaPrimeiroUso();
  else if (estado.tela === "principal") { telaPrincipal(); if (versaoNovaDetectada) mostrarAvisoAtualizacao(); }
  else appEl.innerHTML = `<p class="carregando">Carregando…</p>`;
}

// Aviso de nova versão (D44): botão Atualizar agora, opção Depois e
// aviso se houver campo mexido que pode não ter sido salvo. Nunca
// recarrega sozinho.
let campoMexido = false;
document.addEventListener("input", (e) => {
  if (e.target.matches("input, select, textarea")) campoMexido = true;
  // Máscara do dia/mês do feriado aplicada ao digitar (D81): sem
  // este ouvinte a função existe mas nada formata, que foi a
  // regressão da data da troca. Data completa usa seletor nativo.
  if (e.target.matches('[data-mascara="dia-mes"]'))
    e.target.value = mascararDiaMes(e.target.value);
});
// Aviso pela publicação (D50): ao publicar, a versão nova é gravada
// no servidor (app/versaoPublicada) e a aba aberta recebe na hora
// pela mesma escuta dos dados, sem checagem de tempos em tempos.
// Trocar de aba não recarrega: só mostra o aviso com botão. Fechar e
// reabrir atualiza sozinho, porque o service worker busca o código
// na rede primeiro, revalidando o cache. Depois dispensa aquela
// versão; uma ainda mais nova avisa de novo.
let versaoNovaDetectada = null;
let versaoDispensada = null;
function versaoMaisNova(publicada, atual) {
  const a = String(publicada).split(".").map(Number);
  const b = String(atual).split(".").map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
  }
  return false;
}
function mostrarAvisoAtualizacao() {
  if (estado.tela !== "principal") return;
  // Sem versão mais nova detectada, nenhum aviso: a mensagem do
  // service worker sozinha não mostra aviso em quem já atualizou.
  if (!versaoNovaDetectada || !versaoMaisNova(versaoNovaDetectada, VERSAO)) {
    const caixa = document.getElementById("aviso-atualizacao");
    if (caixa) caixa.hidden = true;
    return;
  }
  if (versaoNovaDetectada === versaoDispensada) return;
  const caixa = document.getElementById("aviso-atualizacao");
  if (caixa) caixa.hidden = false;
}
function escutarVersaoPublicada() {
  const { fsMod, db } = estado.fb;
  if (estado.fb.pararEscutaVersao) estado.fb.pararEscutaVersao();
  estado.fb.pararEscutaVersao = fsMod.onSnapshot(
    fsMod.doc(db, "app", "versaoPublicada"),
    (s) => {
      const publicada = s.exists() ? s.data().versao : null;
      if (publicada && versaoMaisNova(publicada, VERSAO)) {
        versaoNovaDetectada = publicada;
        estado.versaoNovaDetectada = publicada;
        mostrarAvisoAtualizacao();
      } else {
        // Já está na versão publicada: limpa e esconde o aviso.
        versaoNovaDetectada = null;
        estado.versaoNovaDetectada = null;
        const caixa = document.getElementById("aviso-atualizacao");
        if (caixa) caixa.hidden = true;
      }
    },
    () => { /* sem o documento ainda: nenhum aviso, sem erro na tela */ },
  );
}
document.getElementById("atualizar-depois")?.addEventListener("click", () => {
  versaoDispensada = versaoNovaDetectada;
  document.getElementById("aviso-atualizacao").hidden = true;
});
document.getElementById("atualizar-agora")?.addEventListener("click", async (e) => {
  // Só pergunta se há formulário aberto na folha: campoMexido sozinho
  // nunca zerava (digitar o login já marcava) e a confirmação
  // aparecia sempre, parecendo botão morto quando ela não surgia.
  const folhaAberta = !document.getElementById("folha")?.hidden;
  if (folhaAberta && campoMexido &&
      !confirm("Há campo preenchido que pode não ter sido salvo. Atualizar mesmo assim e perder o que não foi salvo?")) return;
  const botao = e.currentTarget;
  const rotuloBotao = botao.innerHTML;
  botao.disabled = true;
  botao.textContent = "Atualizando…";
  // O aviso vem do servidor e pode chegar antes de a página nova
  // estar no ar (publicação propagando). Recarregar nessa hora só
  // trazia o código velho de volta e o aviso persistia, em laço.
  // Confere o código publicado sem cache: se a versão nova ainda
  // não chegou, avisa e não recarrega; a pessoa tenta de novo em
  // instantes, sem perder nada.
  try {
    const resp = await fetch("app.js?atualizar=" + Date.now(), { cache: "no-store" });
    const texto = resp.ok ? await resp.text() : "";
    const noAr = texto.match(/const VERSAO = "([^"]+)";/)?.[1];
    if (!noAr || !versaoMaisNova(noAr, VERSAO)) {
      botao.disabled = false;
      botao.innerHTML = rotuloBotao;
      aviso("A atualização ainda está chegando. Aguarde alguns instantes e toque em Atualizar agora de novo.");
      return;
    }
  } catch { /* sem rede para conferir: segue o caminho normal */ }
  // Limpa o cache do código antes de recarregar, mas com limite de
  // espera: caches.delete e registro.update() podem nunca responder
  // no Safari/PWA, e o clique ficava sem efeito nenhum. Passado o
  // limite, recarrega mesmo assim.
  const limpar = (async () => {
    if ("caches" in window) {
      const chaves = await caches.keys();
      await Promise.all(chaves.filter((c) => c.startsWith("meus-plantoes-")).map((c) => caches.delete(c)));
    }
    const registro = await navigator.serviceWorker?.getRegistration();
    await registro?.update();
  })().catch(() => {});
  await Promise.race([limpar, new Promise((r) => setTimeout(r, 900))]);
  // Endereço com marca de atualização: a página e os arquivos vêm
  // frescos da rede, sem cópia velha do navegador nem da entrega da
  // página. O aplicativo limpa a marca ao abrir já atualizado.
  location.replace(location.pathname + "?atualizar=" + Date.now() + location.hash);
});
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (e.data?.tipo === "meus-plantoes-atualizado") mostrarAvisoAtualizacao();
  });
  navigator.serviceWorker.register("sw.js").catch(() => aviso("Offline não pôde ser preparado neste aparelho."));
}

let promessaFirebase = null;
async function tentarIniciarFirebase() {
  if (promessaFirebase || estado.fb) return;
  promessaFirebase = iniciarFirebase();
  promessaFirebase.catch(() => { promessaFirebase = null; });
  try {
    await comLimite(promessaFirebase, 8000);
  } catch (e) {
    const sessao = lerSessaoLocal();
    if (decidirAberturaSemServidor(
      { sessao, online: navigator.onLine, erro: e }) === "local") {
      if (estado.tela !== "principal") abrirSessaoLocal(sessao);
    } else if (estado.tela !== "principal") {
      estado.erroEntrar = "Não foi possível carregar o servidor de contas. Confira a conexão e recarregue.";
      estado.tela = "entrar";
      render();
    }
  }
}
window.addEventListener("online", () => { tentarIniciarFirebase(); });
if (!firebaseConfigurado()) {
  estado.tela = "config";
  render();
} else {
  // Sem rede na partida: sessão e dados locais abrem já, sem esperar
  // SDK nem servidor. O Firebase tenta em segundo plano e assume
  // quando a conexão voltar (D117).
  if (!navigator.onLine) abrirSessaoLocal();
  tentarIniciarFirebase();
}
