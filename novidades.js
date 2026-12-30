// Novidades por versão, em linguagem simples, separadas em
// Melhorias e Correções (decisão do dono em 28/12/2026, retroativo
// desde a primeira versão pública de 18/12/2026).
// Regra (D77): Novidades só tem item de usuário, em linguagem
// simples. Toda versão nova entra aqui, no topo, na mesma entrega
// que sobe a versão, sempre com melhorias e correcoes. Versão só
// interna entra marcada interna: true, sem item de usuário, não
// aparece na tela nem acende o pontinho; o registro completo dela
// fica no changelog interno do repositório privado.
// Regra (D78): separação por perfil no servidor. Este arquivo é
// público e só guarda item comum a todo perfil. Item de
// administrador nunca entra aqui: a fonte fica no repositório
// privado e o servidor entrega em app/novidadesAdmin, legível só
// por quem administra (regra no Firestore). Versão só de
// administrador entra aqui marcada somenteAdmin: true, sem item,
// contando na sequência do dia sem mostrar nada a quem não
// administra; quem administra vê o item vindo do servidor.
import { versaoExibida } from "./componentes.js";
export const NOVIDADES = [
  { versao: "1.45.20261230.1755.1", data: "30/12/2026",
    melhorias: [],
    correcoes: ["Sem internet, o aplicativo agora abre direto na sua agenda com a sessão e os dados guardados neste aparelho, sem pedir login de novo. Mudança feita sem conexão fica guardada e sincroniza quando a internet voltar."] },
  { versao: "1.45.20261229.2219.5", data: "29/12/2026", somenteAdmin: true,
    melhorias: [], correcoes: [] },
  { versao: "1.44.20261229.1020.4", data: "29/12/2026",
    melhorias: [],
    correcoes: ["Ao instalar o aplicativo no celular, o nome agora fica Meus Plantões inteiro, no iPhone e no Android. Se o ícone antigo continuar só Plantões, remova e instale de novo."] },
  { versao: "1.44.20261229.0930.3", data: "29/12/2026",
    melhorias: ["O detalhe da troca agora usa o tempo certo: trabalhou, trabalha ou trabalhará, e o equivalente para folga.", "A faixa do dia ganhou emoji: Hoje é folga 🎉 e Hoje tem plantão 💼. Amanhã segue o mesmo padrão."],
    correcoes: [] },
  { versao: "1.44.20261229.0921.2", data: "29/12/2026",
    melhorias: [],
    correcoes: ["A faixa do dia agora fala do jeito natural: Hoje é folga ou Hoje tem plantão. Amanhã segue o mesmo padrão."] },
  { versao: "1.44.20261229.0815.1", data: "29/12/2026",
    melhorias: ["Novidades agora é uma lista direta de versões, sem agrupar por data. Continuam aparecendo 20 versões por vez, com Mostrar mais para ver as anteriores."],
    correcoes: [] },
  { versao: "1.44.20261228.2126.82", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Previsão de valores mais limpa no celular: período inteiro sem corte, sem repetir período e base, e cada desconto numa linha fácil de ler."] },
  { versao: "1.44.20261228.2118.81", data: "28/12/2026",
    melhorias: ["Valores agora prevê o IRRF pela tabela oficial, sobre o bruto menos o INSS, com a redução que vale a partir de 2026. Em Descontos da folha, adicione um desconto do tipo IRRF depois do INSS.", "A previsão de valores ficou mais fácil de ler no celular e no computador, com bruto e líquido bem separados."],
    correcoes: [] },
  { versao: "1.43.20261228.2105.80", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Legenda sem repetir o azul do Extra. O dia continua mostrando Extra cedido quando o extra veio de colega."] },
  { versao: "1.43.20261228.2049.79", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Ao lançar a escala do mês, a marca de hoje agora tem cor diferente do dia selecionado."] },
  { versao: "1.43.20261228.2031.78", data: "28/12/2026",
    melhorias: [],
    correcoes: ["O número final da versão agora conta as publicações do dia começando em 1 a cada data, também nas versões anteriores mostradas em Novidades e no rodapé."] },
  { versao: "1.43.20261228.2030.80", data: "28/12/2026",
    melhorias: ["Novidades agora abre mostrando só as versões mais recentes, poucas por vez. Toque em Mostrar mais para ver as anteriores, sem perder o dia e a versão de cada mudança.", "Desconto em Valores agora mostra quando foi alterado e ainda não salvou. Toque em Atualizar para gravar ou em Cancelar para voltar ao que estava salvo. Remover continua pedindo confirmação."],
    correcoes: [] },
  { versao: "1.43.20261228.2020.79", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Extra cedido aparece inteiro no calendário, sem corte, e também na legenda e na lista.", "Remover desconto em Valores agora pede confirmação, para não apagar sem querer."] },
  { versao: "1.43.20261228.2017.78", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Telas conferidas em celular estreito, iPhone, tablet e computador: calendário, janela do dia, menu, Valores e rodapé sem corte nem quebra estranha."] },
  { versao: "1.43.20261228.2005.77", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Rodapé arrumado no celular: autoria e versão ficam numa linha e Novidades e Feedback em outra, sem quebra estranha nem ponto solto."] },
  { versao: "1.43.20261228.1943.76", data: "28/12/2026",
    melhorias: ["Descontos da folha agora ficam em Valores, em cartões próprios para editar, adicionar e remover, sem repetir em Ajustes."],
    correcoes: ["Textos, botões, legenda, menu e janelas conferidos no celular: a opção de projetar o mês futuro não quebra mais a linha de forma feia e nada fica apertado ou cortado."] },
  { versao: "1.43.20261228.1828.75", data: "28/12/2026",
    melhorias: ["Textos mais curtos nas telas, sem repetir o que o selo e o botão já dizem. Folga abre limpa, sem frase explicando a folga."],
    correcoes: [] },
  { versao: "1.43.20261228.1824.74", data: "28/12/2026",
    melhorias: ["Detalhe da troca mais curto: frase direta com quem foi a troca e a outra data uma vez só, no botão roxo clicável do outro dia.", "Horário padrão saiu das telas: diurno e noturno já dizem o horário. Hora só aparece quando foge do padrão."],
    correcoes: [] },
  { versao: "1.43.20261228.1813.73", data: "28/12/2026",
    melhorias: ["Ao cadastrar um plantão tocando no dia, cada opção agora tem a cor dela no calendário: Original rosa, Extra azul, Troca roxa e Cedido bege tracejado, igual à legenda."],
    correcoes: [] },
  { versao: "1.43.20261228.1812.72", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Os campos que você pode preencher ficaram claros, com a borda bem marcada, para não parecerem travados. Campo que é só para ver continua cinza e diferente."] },
  { versao: "1.43.20261228.1808.71", data: "28/12/2026",
    melhorias: [],
    correcoes: ["O símbolo de troca no dia de folga ficou maior e fácil de ver: ele agora fica logo abaixo da palavra Folga, no meio do quadro do dia, sem ficar escondido no canto. A legenda mostra o mesmo símbolo."] },
  { versao: "1.43.20261228.1802.70", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Detalhe do dia mais compacto: cabeçalho com selo do tipo, textos curtos e ações agrupadas, cabendo melhor na tela.", "Folga por troca alinhada com as outras folgas, mesma cor e tracejado discreto.", "Menu do perfil sem opção Conta repetida: tocar no nome e e-mail no topo do menu abre a Conta.", "Previsão do líquido conferida: desconto configurado sobre o saldo após o primeiro desconto agora calcula sempre sobre esse saldo, também em configuração já gravada."] },
  { versao: "1.43.20261228.1752.66", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Folga por troca ficou mais limpa no calendário: o símbolo de troca fica só no canto do dia, com a borda tracejada, sem repetir depois da palavra Folga."] },
  { versao: "1.43.20261228.1735.65", data: "28/12/2026",
    melhorias: ["Valores e Conta saíram de baixo da agenda. O acesso fica só no menu da foto do perfil.", "Dia de escala que vira folga por troca agora aparece como Folga ⇄ no calendário, na legenda, no detalhe e no histórico. O símbolo mostra que houve troca."],
    correcoes: [] },
  { versao: "1.42.20261228.1726.64", data: "28/12/2026",
    melhorias: ["Foto de perfil mais simples: toque na foto ou nas iniciais para abrir Conta, Valores, Ajustes, Novidades, Feedback e Sair, sem setinha ao lado. A foto ampliada fica dentro da Conta."],
    correcoes: ["O X de fechar janela agora fica num círculo alinhado e fixo no topo, visível ao rolar sem cobrir o texto."] },
  { versao: "1.41.20261228.1719.63", data: "28/12/2026",
    melhorias: ["Fechar qualquer janela agora é igual em todo o aplicativo: toque no X no topo, toque fora, arraste para baixo ou use o voltar do aparelho. O botão Fechar embaixo saiu."],
    correcoes: [] },
  { versao: "1.40.20261228.1701.62", data: "28/12/2026",
    melhorias: ["Valores agora mostra previsão do líquido com os descontos que você configurar nos Ajustes, mostrando a base de cada desconto."],
    correcoes: [] },
  { versao: "1.39.20261228.1700.61", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Outro dia da troca agora abre o calendário do aparelho para escolher a data. Antes era campo de números e a data podia ficar sem barras, travando o registro."] },
  { versao: "1.39.20261228.1658.60", data: "28/12/2026", interna: true,
    melhorias: [], correcoes: [] },
  { versao: "1.38.20261228.1653.59", data: "28/12/2026",
    melhorias: ["Backup no seu próprio Google Drive agora está ligado: em Ajustes, conecte sua conta e guarde só os seus plantões lá."],
    correcoes: [] },
  { versao: "1.37.20261228.1642.58", data: "28/12/2026",
    melhorias: ["Na Conta agora aparece a data e a hora do último backup dos seus plantões, no horário de Fortaleza."],
    correcoes: [] },
  { versao: "1.36.20261228.1630.57", data: "28/12/2026",
    melhorias: ["Novidades agora mostram só o que vale para o seu perfil."],
    correcoes: [] },
  { versao: "1.35.20261228.1620.56", data: "28/12/2026", interna: true,
    melhorias: [], correcoes: [] },
  { versao: "1.35.20261228.1618.55", data: "28/12/2026",
    melhorias: ["Rodapé agora diz Desenvolvido por Robson Paiva, com a versão exibida sem a hora."],
    correcoes: [] },
  { versao: "1.35.20261228.1611.54", data: "28/12/2026", somenteAdmin: true,
    melhorias: [], correcoes: [] },
  { versao: "1.35.20261228.1608.53", data: "28/12/2026",
    melhorias: ["Na interface, taxa agora se chama valor da hora."],
    correcoes: [] },
  { versao: "1.35.20261228.1605.52", data: "28/12/2026", somenteAdmin: true,
    melhorias: [], correcoes: [] },
  { versao: "1.35.20261228.1601.51", data: "28/12/2026",
    melhorias: ["No menu do perfil, tocar no nome ou na foto abre a Conta. E-mail longo não quebra mais a linha, termina com reticências."],
    correcoes: [] },
  { versao: "1.35.20261228.1600.50", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Botão Fechar dos popups não cobre mais o conteúdo: todo popup reserva espaço embaixo para rolar até o fim. A foto ampliada sem foto também não fica cortada."] },
  { versao: "1.35.20261228.1557.49", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Novidades dos dias 18, 19 e 26 de dezembro agora mostram cada versão separada, com seu número final próprio, em vez de uma entrada agrupada por dia."] },
  { versao: "1.35.20261228.1549.48", data: "28/12/2026",
    melhorias: ["A versão mostrada no aplicativo agora vem sem a hora, com um número final que diferencia cada versão do dia. Vale também para as versões antigas em Novidades."],
    correcoes: [] },
  { versao: "1.34.20261228.1524", data: "28/12/2026",
    melhorias: ["Cadastro agora pede nome e sobrenome separados, os dois obrigatórios. Conta antiga sem sobrenome recebe convite para completar, sem travar o uso."],
    correcoes: ["Novidades de volta ao desenho certo: dentro de cada dia, cada versão com suas Melhorias e Correções separadas."] },
  { versao: "1.33.20261228.1520", data: "28/12/2026",
    melhorias: ["Na tela inicial, tocar na foto ou nas iniciais abre a foto ampliada, sem trocar ali. Adicionar ou trocar foto fica só dentro da Conta."],
    correcoes: [] },
  { versao: "1.32.20261228.1513", data: "28/12/2026",
    melhorias: ["Foto de perfil mais simples: toque no redondo com suas iniciais ou foto, no topo ou na Conta, para adicionar ou trocar a foto direto. A seta ao lado abre as opções da conta. Na Conta, Valores e Ajustes são itens clicáveis direto, sem botão Abrir ou Editar. Auditoria e listas sem número total que não ajuda."],
    correcoes: ["Hora da Auditoria agora no fuso de Fortaleza, em dia/mês/ano e hora de 24h. Antes aparecia três horas no futuro. Datas curtas e do Feedback no mesmo formato."] },
  { versao: "1.31.20261228.1509", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Popups como Novidades, Feedback e detalhe do dia agora têm um botão Fechar só, centralizado embaixo. Antes apareciam dois."] },
  { versao: "1.31.20261228.1507", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Novidades com a data como título principal do dia e a versão mantida dentro de Melhorias e Correções, como subtítulo de cada grupo."] },
  { versao: "1.30.20261228.1504", data: "28/12/2026",
    melhorias: ["Previsão de valores mais clara: valor bruto da folha em destaque, período da folha e quantidade de plantões logo abaixo, detalhe por categoria recolhível."],
    correcoes: [] },
  { versao: "1.29.20261228.1500", data: "28/12/2026",
    melhorias: ["Novidades agora agrupadas por data: toque na data para abrir ou fechar o dia, com Melhorias e Correções separadas dentro dele."],
    correcoes: [] },
  { versao: "1.28.20261228.1454", data: "28/12/2026", somenteAdmin: true,
    melhorias: [], correcoes: [] },
  { versao: "1.27.20261228.1452", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Detalhe do dia agora tem um botão Fechar só, centralizado embaixo. Antes apareciam dois."] },
  { versao: "1.27.20261228.1447", data: "28/12/2026",
    melhorias: ["Histórico de movimentações sem número no título. O Mostrar mais continua, mostrando poucos por vez."],
    correcoes: ["Atualizar agora na web agora troca a versão de verdade. Antes ele podia recarregar, voltar a versão antiga e o aviso ficar aparecendo sem mudar o número da versão."] },
  { versao: "1.27.20261228.1441", data: "28/12/2026",
    melhorias: [],
    correcoes: ["No filtro do Histórico, apagar com backspace não faz mais a página subir. O foco, a rolagem e a seção aberta ficam no mesmo lugar."] },
  { versao: "1.27.20261228.1438", data: "28/12/2026",
    melhorias: [],
    correcoes: ["No Histórico de movimentações, tocar em Mostrar mais agora mantém a seção aberta e mostra a próxima leva, sem recolher tudo.", "Botão Mostrar mais deste dia agora fica centralizado e legível no celular."] },
  { versao: "1.27.20261228.1435", data: "28/12/2026",
    melhorias: ["Agora dá para colocar foto de perfil opcional na Conta. Sem foto, aparecem suas iniciais. No topo, tocar na foto ou nas iniciais abre Conta, Valores, Ajustes, Novidades, Feedback e Sair."],
    correcoes: [] },
  { versao: "1.26.20261228.1422", data: "28/12/2026",
    melhorias: ["Histórico de movimentações: quando um dia tem muitas movimentações, agora aparece Mostrar mais deste dia dentro do próprio dia, além do Mostrar mais geral. Continua mostrando 20 por vez no total."],
    correcoes: [] },
  { versao: "1.25.20261228.1418", data: "28/12/2026",
    melhorias: ["Recuperar senha agora fica bem visível na tela de entrar, logo abaixo da senha, com orientação simples para receber o link por e-mail."],
    correcoes: [] },
  { versao: "1.24.20261228.1415", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Histórico de movimentações agora mostra 20 por vez de verdade, nas duas agendas. Antes podia mostrar tudo de uma vez."] },
  { versao: "1.23.20261228.1410", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Botão Fechar flutuante dos popups agora fica centralizado e menor, sem ocupar a largura inteira."] },
  { versao: "1.23.20261228.1405", data: "28/12/2026",
    melhorias: ["Atalho Valores abaixo da agenda, sem mostrar nenhum valor na tela principal.", "Popups como Novidades agora têm botão Fechar flutuante embaixo, sempre visível sem procurar fora da janela.", "Histórico de movimentações mais claro: cartão com cor por tipo, data com dia da semana, como era antes e como ficou depois, busca por colega, data ou tipo e poucos itens por vez com Mostrar mais. Vale na sua Conta."],
    correcoes: [] },
  { versao: "1.22.20261228.1353", data: "28/12/2026",
    melhorias: ["Feedback agora aceita uma imagem opcional, com prévia antes de enviar. Ela é comprimida no aparelho e só quem cuida do aplicativo vê."],
    correcoes: [] },
  { versao: "1.21.20261228.1348", data: "28/12/2026",
    melhorias: ["Nome agora é obrigatório ao criar conta, com convite ou na lista de espera. Quem já tinha conta sem nome recebe um convite para completar, sem travar o uso, e nenhum nome é preenchido sem a pessoa escrever e confirmar."],
    correcoes: [] },
  { versao: "1.20.20261228.1344", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Aviso de nova versão com o texto em cima e os botões embaixo, sem ocupar a largura toda da tela e sem cobrir a linha com a versão no fim da página."] },
  { versao: "1.20.20261228.1325", data: "28/12/2026",
    melhorias: ["Auditoria super detalhada na Conta: cada mudança mostra quem fez, quando, como estava antes, como ficou depois, de onde veio, versão do aplicativo e ambiente. Tem busca e mostra poucos eventos por vez, com botão Mostrar mais. Eventos antigos têm retenção de 5 anos ou 2.000 eventos."],
    correcoes: [] },
  { versao: "1.19.20261228.1315", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Auditoria e Histórico na Conta agora abrem e fecham como as outras seções, sem esconder o resultado da verificação."] },
  { versao: "1.19.20261228.1314", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Aviso de nova versão em uma linha só, sem quebrar nem cobrir o conteúdo. Cabeçalhos e botões ajustados para celular estreito, celular comum, tablet e computador."] },
  { versao: "1.19.20261228.1309", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Cabeçalho do calendário no celular não quebra mais em mês longo, como dezembro, e os dias da semana não cortam."] },
  { versao: "1.19.20261228.1306", data: "28/12/2026",
    melhorias: ["Em Ajustes, dá para escolher abrir o calendário em Mês ou Lista."],
    correcoes: [] },
  { versao: "1.18.20261228.1254", data: "28/12/2026",
    melhorias: [],
    correcoes: ["O aviso de nova versão agora fica no topo da tela, sem cobrir a linha com a versão no fim da página."] },
  { versao: "1.18.20261228.1250", data: "28/12/2026",
    melhorias: [],
    correcoes: ["O botão Atualizar agora responde ao clicar e recarrega o aplicativo. Antes ele podia ficar sem efeito."] },
  { versao: "1.18.20261228.1247", data: "28/12/2026",
    melhorias: ["Em Novidades, depois de rolar a lista, aparece um botão para voltar ao topo."],
    correcoes: [] },
  { versao: "1.18.20261228.1244", data: "28/12/2026",
    melhorias: ["Novidades agora separa o que é melhoria do que é correção em cada versão, desde a primeira versão."],
    correcoes: [] },
  { versao: "1.17.20261228.1235", data: "28/12/2026",
    melhorias: [],
    correcoes: [
      "O pontinho vermelho de Novidades some depois de abrir a tela.",
      "Ao trocar entre Tenho convite e Lista de espera, o e-mail digitado não volta ao valor antigo e o aviso de erro não fica preso na outra aba.",
    ] },
  { versao: "1.17.20261228.1221", data: "28/12/2026",
    melhorias: [],
    correcoes: ["O aviso de nova versão some depois de atualizar. Antes ele podia voltar toda vez, mesmo já estando na versão nova."] },
  { versao: "1.17.20261228.1217", data: "28/12/2026",
    melhorias: ["Novidades agora mostra também o que mudou desde a primeira versão, agrupado por dia."],
    correcoes: [] },
  { versao: "1.16.20261228.1205", data: "28/12/2026",
    melhorias: ["Quando sair versão nova, o aviso chega na hora com o aplicativo aberto, sem ele ficar conferindo de tempos em tempos. Fechar e abrir de novo já entra na versão nova."],
    correcoes: [
      "Salvar e remover plantão voltaram a funcionar. A versão anterior dizia removido e depois mostrava sem permissão, sem salvar de verdade.",
      "A mensagem de sucesso só aparece depois que a gravação confirma. Se não salvar, o aplicativo avisa e desfaz na tela.",
    ] },
  { versao: "1.15.20261228.1152", data: "28/12/2026",
    melhorias: [
      "Agora aparece Sincronizando e Atualizado na tela quando uma mudança chega de outro aparelho.",
      "Se a agenda mudar em outro aparelho, o aplicativo avisa e não salva por cima sem você revisar.",
      "Se sair versão nova, o aplicativo pede para atualizar antes de mexer, para uma versão antiga não desfazer mudança feita em outro aparelho.",
    ],
    correcoes: [] },
  { versao: "1.14.20261228.1144", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Troca para dia que você já tem plantão agora é bloqueada com aviso, sem registrar nada. Troca certa é ceder um dia da sua escala e pegar um dia de folga para trabalhar."] },
  { versao: "1.14.20261228.1130", data: "28/12/2026",
    melhorias: ["Histórico de movimentações agora agrupado por dia, do mais recente para o mais antigo, em seção que abre e fecha. Sem valores."],
    correcoes: [] },
  { versao: "1.13.20261228.1115", data: "28/12/2026",
    melhorias: ["Com o aplicativo já aberto, ele agora confere se saiu versão nova e mostra o aviso de atualizar, sem precisar fechar e abrir."],
    correcoes: [] },
  { versao: "1.13.20261228.1101", data: "28/12/2026",
    melhorias: ["Dia Trocado agora tem cor de folga e a legenda mostra Trocado = folga. O nome continua Trocado."],
    correcoes: [] },
  { versao: "1.12.20261228.1051", data: "28/12/2026",
    melhorias: [],
    correcoes: ["O aplicativo não fica mais preso em Carregando ao abrir."] },
  { versao: "1.12.20261228.1046", data: "28/12/2026", somenteAdmin: true,
    melhorias: [], correcoes: [] },
  { versao: "1.12.20261228.1037", data: "28/12/2026",
    melhorias: [
      "Nova tela Novidades: veja o que mudou em cada versão, em linguagem simples.",
      "Um pontinho mostra quando há novidade que você ainda não viu.",
    ],
    correcoes: [] },
  { versao: "1.11.20261228.1034", data: "28/12/2026",
    melhorias: ["Quando sair versão nova, aparece um aviso com Atualizar agora ou Depois. Nada recarrega sozinho."],
    correcoes: [] },
  { versao: "1.11.20261228.1029", data: "28/12/2026",
    melhorias: [
      "Calendário mais limpo: plantão de dia sem hora repetida, noite e 24h marcados no dia.",
      "Troca e cedido com cores separadas. Tocando na outra data da troca, você vai direto para ela.",
    ],
    correcoes: [] },
  { versao: "1.11.20261228.1022", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Dia que você trocou agora aparece como Trocado. Cedido fica só para quando você cede sem receber outro dia."] },
  { versao: "1.11.20261228.1017", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Ao abrir um dia, a lista de turno não abre mais sozinha."] },
  { versao: "1.11.20261228.0958", data: "28/12/2026",
    melhorias: [],
    correcoes: ["Na troca, digite a data só com números. As barras entram sozinhas."] },
  { versao: "1.11.20261226.2048", data: "26/12/2026",
    melhorias: [],
    correcoes: [
      "Datas e horas em português, no formato dia/mês/ano e 24 horas.",
      "Valores mostra o total mesmo quando está zerado. Conta e Ajustes ganharam título.",
      "Mostrar senha ficou junto do campo de senha.",
    ] },
  { versao: "1.11.20261226.1435", data: "26/12/2026", somenteAdmin: true,
    melhorias: [], correcoes: [] },
  { versao: "1.11.20261226.1428", data: "26/12/2026",
    melhorias: [],
    correcoes: ["O aplicativo instalado abre melhor sem internet."] },
  { versao: "1.10.20261226.1348", data: "26/12/2026", somenteAdmin: true,
    melhorias: [], correcoes: [] },
  { versao: "1.9.20261219.0639", data: "19/12/2026",
    melhorias: ["Agora dá para editar o nome da conta."],
    correcoes: [] },
  { versao: "1.8.20261219.0622", data: "19/12/2026",
    melhorias: [],
    correcoes: ["Correções de uma revisão completa: conta, convite, calendário, valores, backup e telas."] },
  { versao: "1.7.20261218.2313", data: "18/12/2026",
    melhorias: [],
    correcoes: ["Feedback passou a ter caminho de reserva: se o envio principal falhar, usa o outro, sem enviar duas vezes."] },
  { versao: "1.6.20261218.2308", data: "18/12/2026",
    melhorias: ["Botão para voltar ao topo depois de rolar a tela."],
    correcoes: [] },
  { versao: "1.6.20261218.2306", data: "18/12/2026",
    melhorias: ["Botão Hoje ficou entre as setas de trocar de mês."],
    correcoes: [] },
  { versao: "1.6.20261218.2305", data: "18/12/2026",
    melhorias: [],
    correcoes: ["Dias do calendário alinhados, sem um dia ficar mais alto que o outro."] },
  { versao: "1.5.20261218.2302", data: "18/12/2026",
    melhorias: ["Botão Hoje visível para voltar ao mês atual."],
    correcoes: [] },
  { versao: "1.3.20261218.2257", data: "18/12/2026",
    melhorias: ["Botão Feedback para enviar sugestão, com nome e e-mail automáticos."],
    correcoes: [] },
  { versao: "1.2.20261218.2252", data: "18/12/2026",
    melhorias: [],
    correcoes: ["Texto de salvamento saiu da tela principal, que ficou mais limpa."] },
  { versao: "1.2.20261218.2247", data: "18/12/2026",
    melhorias: ["Rodapé com quem fez e a versão do aplicativo."],
    correcoes: [] },
  { versao: "1.1.20261218.2242", data: "18/12/2026",
    melhorias: ["Exportar calendário, conferir demonstrativo, auditoria, filtros no histórico, sugestão de dias vizinhos, arrastar para trocar de mês e lançar a escala de vários dias com prévia."],
    correcoes: [] },
  { versao: "1.0.20261218.2237", data: "18/12/2026",
    melhorias: ["Primeiro uso com botão Pular em cada passo, sem campo obrigatório."],
    correcoes: [] },
  { versao: "1.0.20261218.2236", data: "18/12/2026",
    melhorias: [],
    correcoes: ["Usar código de convite ficou mais confiável, com aviso claro mostrando o e-mail da conta."] },
  { versao: "1.0.20261218.2226", data: "18/12/2026",
    melhorias: [],
    correcoes: ["Tela não corta mais no celular com e-mail ou código longo."] },
  { versao: "1.0.20261218.2214", data: "18/12/2026",
    melhorias: [],
    correcoes: ["Depois de confirmar o e-mail, o botão de continuar entra de verdade, sem ficar travado."] },
  { versao: "1.0.20261218.2210", data: "18/12/2026",
    melhorias: [
      "Primeira versão pública registrada: conta com convite ou lista de espera, entrar com Google ou e-mail e senha, e convite com código.",
      "Calendário de plantões com troca, extra, cedido, limite, descanso, feriados e projeção.",
      "Valores previstos, exportar e importar arquivo, histórico e desfazer.",
      "Instalar no celular e usar sem internet, sincronizando ao voltar a conexão.",
    ],
    correcoes: [] },
];
export function temNovidadeNaoVista(versaoAtual, ultimaVista) {
  // Versão só interna não acende o pontinho; vale a última novidade
  // de usuário ainda não vista.
  const atual = NOVIDADES.find((n) => n.versao === versaoAtual);
  if (atual?.interna || atual?.somenteAdmin) {
    const ultimaVisivel = NOVIDADES.find((n) => !n.interna && !n.somenteAdmin);
    return ultimaVista !== versaoAtual && ultimaVista !== ultimaVisivel?.versao;
  }
  return ultimaVista !== versaoAtual;
}

// Lista direta de versões (D110, sem agrupamento por data),
// mais nova primeiro. Dentro de cada versão, Melhorias e
// Correções separados. A data fica no cabeçalho da versão.
export function listarNovidades(novidades) {
  const totalPorData = new Map();
  for (const n of novidades) totalPorData.set(n.data, (totalPorData.get(n.data) || 0) + 1);
  const posicaoPorData = new Map();
  const versoes = [];
  for (const n of novidades) {
    const posicao = posicaoPorData.get(n.data) || 0;
    posicaoPorData.set(n.data, posicao + 1);
    // Lista é mais nova primeiro; sequência do dia é cronológica.
    const sequencia = totalPorData.get(n.data) - posicao;
    // Versão só interna ou só de administrador (sem item vindo do
    // servidor) conta na sequência do dia, mas não aparece.
    if (n.interna || (n.somenteAdmin && !n.melhorias.length && !n.correcoes.length)) continue;
    if (!n.melhorias.length && !n.correcoes.length) continue;
    versoes.push({ versao: n.versao, data: n.data, exibida: versaoExibida(n.versao, sequencia),
      melhorias: [...n.melhorias], correcoes: [...n.correcoes] });
  }
  return versoes;
}

// Paginação das Novidades (D103, mantida na D110): 20 versões
// por vez no total; Mostrar mais revela a próxima leva.
export function paginarNovidades(novidades, limite = 20) {
  const todas = listarNovidades(novidades);
  const versoes = todas.slice(0, Math.max(limite || 0, 0));
  return { versoes, totalVersoes: todas.length,
    versoesVisiveis: versoes.length, temMais: versoes.length < todas.length };
}

// Para rodapé, Conta e Auditoria: acha a sequência registrada da
// versão antiga; versão nova já traz o identificador nela mesma.
export function versaoExibidaRegistrada(versao) {
  const totalPorData = new Map();
  for (const n of NOVIDADES) totalPorData.set(n.data, (totalPorData.get(n.data) || 0) + 1);
  const posicaoPorData = new Map();
  for (const n of NOVIDADES) {
    const posicao = posicaoPorData.get(n.data) || 0;
    posicaoPorData.set(n.data, posicao + 1);
    if (n.versao === versao) return versaoExibida(n.versao, totalPorData.get(n.data) - posicao);
  }
  return versaoExibida(versao);
}

// Junta o item comum (arquivo público) com o item de administrador
// vindo do servidor (app/novidadesAdmin). Só quem administra recebe
// o segundo; para os demais esta função nem é chamada com ele.
export function mesclarNovidades(comuns, doServidor) {
  const porVersao = new Map(comuns.map((n) => [n.versao,
    { ...n, melhorias: [...n.melhorias], correcoes: [...n.correcoes] }]));
  for (const item of Array.isArray(doServidor) ? doServidor : []) {
    if (!item?.versao) continue;
    const base = porVersao.get(item.versao) ||
      { versao: item.versao, data: item.data || "", melhorias: [], correcoes: [] };
    base.melhorias.push(...(Array.isArray(item.melhorias) ? item.melhorias : []));
    base.correcoes.push(...(Array.isArray(item.correcoes) ? item.correcoes : []));
    porVersao.set(item.versao, base);
  }
  return comuns.map((n) => porVersao.get(n.versao));
}
