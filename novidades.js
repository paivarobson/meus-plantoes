// Novidades por versão, em linguagem simples.
// Regra: o texto nasce junto da publicação. Toda versão nova entra
// aqui, no topo, na mesma entrega que sobe a versão.
export const NOVIDADES = [
  { versao: "1.17.20261228.1235", data: "28/12/2026", itens: [
    "Correção: o pontinho vermelho de Novidades some depois de abrir a tela.",
    "Correção: ao trocar entre Tenho convite e Lista de espera, o e-mail digitado não volta ao valor antigo e o aviso de erro não fica preso na outra aba.",
  ]},
  { versao: "1.17.20261228.1221", data: "28/12/2026", itens: [
    "Correção: o aviso de nova versão some depois de atualizar. Antes ele podia voltar toda vez, mesmo já estando na versão nova.",
  ]},
  { versao: "1.17.20261228.1217", data: "28/12/2026", itens: [
    "Novidades agora mostra também o que mudou desde a primeira versão, agrupado por dia.",
  ]},
  { versao: "1.16.20261228.1205", data: "28/12/2026", itens: [
    "Correção importante: salvar e remover plantão voltaram a funcionar. A versão anterior dizia removido e depois mostrava sem permissão, sem salvar de verdade.",
    "Agora a mensagem de sucesso só aparece depois que a gravação confirma. Se não salvar, o aplicativo avisa e desfaz na tela.",
    "Quando sair versão nova, o aviso chega na hora com o aplicativo aberto, sem ele ficar conferindo de tempos em tempos. Fechar e abrir de novo já entra na versão nova.",
  ]},
  { versao: "1.15.20261228.1152", data: "28/12/2026", itens: [
    "Agora aparece Sincronizando e Atualizado na tela quando uma mudança chega de outro aparelho.",
    "Se a agenda mudar em outro aparelho, o aplicativo avisa e não salva por cima sem você revisar.",
    "Se sair versão nova, o aplicativo pede para atualizar antes de mexer, para uma versão antiga não desfazer mudança feita em outro aparelho.",
  ]},
  { versao: "1.14.20261228.1144", data: "28/12/2026", itens: [
    "Troca para dia que você já tem plantão agora é bloqueada com aviso, sem registrar nada. Troca certa é ceder um dia da sua escala e pegar um dia de folga para trabalhar.",
  ]},
  { versao: "1.14.20261228.1130", data: "28/12/2026", itens: [
    "Histórico de movimentações agora agrupado por dia, do mais recente para o mais antigo, em seção que abre e fecha. Sem valores.",
  ]},
  { versao: "1.13.20261228.1115", data: "28/12/2026", itens: [
    "Com o aplicativo já aberto, ele agora confere se saiu versão nova e mostra o aviso de atualizar, sem precisar fechar e abrir.",
  ]},
  { versao: "1.13.20261228.1101", data: "28/12/2026", itens: [
    "Dia Trocado agora tem cor de folga e a legenda mostra Trocado = folga. O nome continua Trocado.",
  ]},
  { versao: "1.12.20261228.1051", data: "28/12/2026", itens: [
    "Correção: o aplicativo não fica mais preso em Carregando ao abrir.",
  ]},
  { versao: "1.12.20261228.1046", data: "28/12/2026", itens: [
    "Ao abrir a agenda de uma pessoa na Administração, ela agora abre já no calendário, no topo da tela.",
  ]},
  { versao: "1.12.20261228.1037", data: "28/12/2026", itens: [
    "Nova tela Novidades: veja o que mudou em cada versão, em linguagem simples.",
    "Um pontinho mostra quando há novidade que você ainda não viu.",
  ]},
  { versao: "1.11.20261228.1034", data: "28/12/2026", itens: [
    "Quando sair versão nova, aparece um aviso com Atualizar agora ou Depois. Nada recarrega sozinho.",
  ]},
  { versao: "1.11.20261228.1029", data: "28/12/2026", itens: [
    "Calendário mais limpo: plantão de dia sem hora repetida, noite e 24h marcados no dia.",
    "Troca e cedido com cores separadas. Tocando na outra data da troca, você vai direto para ela.",
  ]},
  { versao: "1.11.20261228.1022", data: "28/12/2026", itens: [
    "Dia que você trocou agora aparece como Trocado. Cedido fica só para quando você cede sem receber outro dia.",
  ]},
  { versao: "1.11.20261228.1017", data: "28/12/2026", itens: [
    "Ao abrir um dia, a lista de turno não abre mais sozinha.",
  ]},
  { versao: "1.11.20261228.0958", data: "28/12/2026", itens: [
    "Na troca, digite a data só com números. As barras entram sozinhas.",
  ]},
  { versao: "1.11 de 26/12/2026", data: "26/12/2026", itens: [
    "Datas e horas em português, no formato dia/mês/ano e 24 horas.",
    "Valores mostra o total mesmo quando está zerado. Conta e Ajustes ganharam título.",
    "Mostrar senha ficou junto do campo de senha.",
    "Na Administração, conta pendente ganhou botão Recusar, com confirmação antes.",
    "O aplicativo instalado abre melhor sem internet.",
    "Quem administra passou a ver a agenda de cada pessoa, só para olhar, sem valores.",
  ]},
  { versao: "1.9 de 19/12/2026", data: "19/12/2026", itens: [
    "Agora dá para editar o nome da conta.",
    "Correções de uma revisão completa: conta, convite, calendário, valores, backup e telas.",
  ]},
  { versao: "1.0 a 1.7 de 18/12/2026", data: "18/12/2026", itens: [
    "Primeira versão pública: conta com convite ou lista de espera, entrar com Google ou e-mail e senha.",
    "Calendário de plantões com troca, extra, cedido, limite, descanso, feriados e projeção.",
    "Valores previstos, exportar e importar arquivo, histórico e desfazer.",
    "Instalar no celular e usar sem internet, sincronizando ao voltar a conexão.",
    "Botão Hoje, voltar ao topo e botão Feedback para enviar sugestão.",
    "Rodapé com a versão do aplicativo.",
  ]},
];
export function temNovidadeNaoVista(versaoAtual, ultimaVista) {
  return ultimaVista !== versaoAtual;
}
