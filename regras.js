// Regras puras do Meus Plantões (versão pública). Sem DOM, sem rede:
// a mesma lógica roda na tela e nos testes em tests/.
//
// Modelo de dados (documento único por pessoa):
//   originais:     [{ id, data: "AAAA-MM-DD", turno: "diurno"|"noturno"|"24h" }]
//   movimentacoes: [{ id, tipo: "extra"|"troca"|"cessao",
//                     origem: "vaga_aberta"|"cedido_colega"|"a_confirmar"|null,
//                     colega, nota, desfeita: bool,
//                     dias: [{ data, papel: "cedido"|"recebido"|"extra", turno }] }]
//   ajustes:       ver AJUSTES_PADRAO
//
// Regras centrais:
// - Rosa é a escala original e nunca some por movimentação.
// - Extra é azul e tem origem; troca é roxa; dia cedido fica tracejado.
// - Limite mensal (padrão 3) conta só troca e dia cedido pela pessoa.
//   Extra de qualquer origem não conta.
// - Descanso alerta e simula, nunca impede o lançamento.

import { dataValida, feriadoNaData, somarDias } from "./feriados.js";

export { somarDias };

export const AJUSTES_PADRAO = {
  nome: "",
  capitalUf: "",
  inicioDiurno: "07:00",
  fimDiurno: "19:00",
  inicioNoturno: "19:00",
  fimNoturno: "07:00",
  limiteMovimentacoesMes: 3,
  maxDiasSeguidos: 3,
  folgaAposMaximo: 2,
  evitarFolgaUnicaAposSequencia: true,
  evitarPadraoDoisUm: true,
  // Feriados: camadas ligadas e regra de valor por camada.
  // Padrão: nacional e estadual pagam como fim de semana;
  // municipal paga como dia de semana. Tudo configurável.
  feriadosCamadas: { nacional: true, estadual: true, municipal: true },
  feriadoNacionalComoFds: true,
  feriadoEstadualComoFds: true,
  feriadoMunicipalComoFds: false,
  feriadosOcultos: [],
  feriadosPersonalizados: [],
  // Previsão de valores: valor bruto da hora, em centavos.
  // Nascem em branco (null): sem valor da hora, a tela mostra só as horas.
  taxaDiurnaSemanaCentavos: null,
  taxaDiurnaFdsCentavos: null,
  taxaNoturnaSemanaCentavos: null,
  taxaNoturnaFdsCentavos: null,
  // Janela da folha: padrão dia 21 de um mês ao dia 20 do seguinte.
  janelaInicioDia: 21,
  janelaFimDia: 20,
  visaoCalendario: "mes", // "mes" | "linha_do_tempo"
  projecaoLigada: true, // mês futuro sem escala: trabalha 1, folga 2
  descontosFolha: [], // [{id,nome,tipo:"percentual"|"fixo"|"irrf",percentual,valorCentavos,dependentes,descontoSimplificado,ativo}]
  backupAutomaticoDrive: false,
  ultimoBackupDrive: "",
};

export function ajustesComPadrao(ajustes) {
  const a = { ...AJUSTES_PADRAO, ...(ajustes || {}) };
  a.feriadosCamadas = { ...AJUSTES_PADRAO.feriadosCamadas, ...((ajustes || {}).feriadosCamadas || {}) };
  return a;
}

// Horário padrão implícito (D95): diurno e noturno padrão não
// mostram hora em tela nenhuma. Hora só aparece fora do padrão
// configurado; 24h mostra só a marca quando começa no padrão.
export function horaCurta(horario) {
  if (typeof horario !== "string") return "";
  const [h, m] = horario.split(":");
  if (h === undefined || m === undefined) return horario;
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
}
export function horaNoQuadro(turno, ajustes) {
  const a = ajustesComPadrao(ajustes);
  if (turno === "noturno")
    return a.inicioNoturno === AJUSTES_PADRAO.inicioNoturno && a.fimNoturno === AJUSTES_PADRAO.fimNoturno
      ? "" : `${horaCurta(a.inicioNoturno)}–${horaCurta(a.fimNoturno)}`;
  if (turno === "diurno")
    return a.inicioDiurno === AJUSTES_PADRAO.inicioDiurno && a.fimDiurno === AJUSTES_PADRAO.fimDiurno
      ? "" : `${horaCurta(a.inicioDiurno)}–${horaCurta(a.fimDiurno)}`;
  if (turno === "24h") return "24h";
  return "";
}
export function horaCompletaTurno(turno, ajustes) {
  const a = ajustesComPadrao(ajustes);
  if (turno === "noturno")
    return a.inicioNoturno === AJUSTES_PADRAO.inicioNoturno && a.fimNoturno === AJUSTES_PADRAO.fimNoturno
      ? "Noturno" : `Noturno ${a.inicioNoturno}–${a.fimNoturno}`;
  if (turno === "24h")
    return a.inicioDiurno === AJUSTES_PADRAO.inicioDiurno
      ? "24h" : `24h, ${a.inicioDiurno} às ${a.inicioDiurno} do dia seguinte`;
  return a.inicioDiurno === AJUSTES_PADRAO.inicioDiurno && a.fimDiurno === AJUSTES_PADRAO.fimDiurno
    ? "Diurno" : `Diurno ${a.inicioDiurno}–${a.fimDiurno}`;
}

export function diasEntre(inicio, fim) {
  const out = [];
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) out.push(d);
  return out;
}


// Agenda efetiva: Map data -> { tipo, turno, movimentacaoId?, original?,
// conflitos: [{ data, codigo, texto, movimentacaoId? }] }
// tipo: "original" | "extra" | "troca" | "cedido".
// A original (rosa) nunca some: extra ou troca sobre dia original não
// troca o tipo, vira conflito registrado no dia e em agenda.conflitos.
// Precedência determinística, sem depender da ordem da lista:
// original > dia cedido (só com original) > extra/troca em dia livre.
// Entre movimentações disputando o mesmo dia, vale a de menor id e as
// demais viram conflito. Cessão sem original não cria dia fantasma.
export function agendaEfetiva(originais, movimentacoes) {
  const agenda = new Map();
  const conflitos = [];
  const registrar = (data, codigo, texto, movimentacaoId) => {
    const conflito = { data, codigo, texto, ...(movimentacaoId ? { movimentacaoId } : {}) };
    conflitos.push(conflito);
    const atual = agenda.get(data);
    if (atual) atual.conflitos.push(conflito);
    return conflito;
  };
  for (const p of originais || []) {
    if (!p || !dataValida(p.data)) continue;
    if (agenda.has(p.data)) {
      registrar(p.data, "original-duplicado",
        `Há mais de um plantão original em ${p.data}; vale o primeiro (${agenda.get(p.data).turno}) e o duplicado (${p.turno || "diurno"}) precisa ser corrigido.`);
      continue;
    }
    agenda.set(p.data, {
      tipo: "original",
      turno: p.turno || "diurno",
      original: { id: p.id ?? null, turno: p.turno || "diurno" },
      conflitos: [],
    });
  }
  const ativas = (movimentacoes || [])
    .filter((m) => m && !m.desfeita && Array.isArray(m.dias))
    .slice()
    .sort((x, y) => String(x.id ?? "").localeCompare(String(y.id ?? "")));
  // 1) Dias cedidos: só valem sobre original ainda não cedido.
  for (const m of ativas) {
    for (const d of m.dias) {
      if (!d || d.papel !== "cedido" || !dataValida(d.data)) continue;
      const atual = agenda.get(d.data);
      if (!atual || !atual.original) {
        registrar(d.data, "cessao-sem-original",
          `Dia cedido em ${d.data} sem plantão original nesse dia; nada foi cedido.`, m.id);
      } else if (atual.tipo === "cedido") {
        registrar(d.data, "cessao-duplicada",
          `O dia ${d.data} já estava cedido por outra movimentação; a segunda cessão não vale.`, m.id);
      } else {
        atual.tipo = "cedido";
        atual.movimentacaoId = m.id;
        atual.movimentacaoTipo = m.tipo;
      }
    }
  }
  // 2) Extra e dia recebido: só ocupam dia livre (sem original).
  for (const m of ativas) {
    for (const d of m.dias) {
      if (!d || (d.papel !== "extra" && d.papel !== "recebido") || !dataValida(d.data)) continue;
      const atual = agenda.get(d.data);
      const rotulo = d.papel === "extra" ? "Extra" : "Dia recebido em troca";
      if (atual && atual.original && atual.tipo === "original") {
        registrar(d.data, "trabalho-sobre-original",
          `${rotulo} em ${d.data} cai sobre plantão original; a original continua valendo e o lançamento precisa ser corrigido.`, m.id);
      } else if (atual && atual.tipo === "cedido") {
        registrar(d.data, "trabalho-sobre-cedido",
          `${rotulo} em ${d.data} cai sobre dia cedido; o dia continua cedido e o lançamento precisa ser corrigido.`, m.id);
      } else if (atual) {
        registrar(d.data, "trabalho-duplicado",
          `${rotulo} em ${d.data} disputa o dia com outra movimentação; vale a primeira e esta precisa ser corrigida.`, m.id);
      } else {
        agenda.set(d.data, {
          tipo: d.papel === "extra" ? "extra" : "troca",
          turno: d.turno || "diurno",
          movimentacaoId: m.id,
          movimentacaoTipo: m.tipo,
          conflitos: [],
        });
      }
    }
  }
  agenda.conflitos = conflitos;
  return agenda;
}

// Rótulo de exibição do dia: dia original de troca vinculada é
// "Folga" com o símbolo ⇄ abaixo da descrição do quadro (D84/D86/D91); "Cedido" é só cessão sem outro dia em troca. O tipo
// interno segue "cedido" nos dois casos (não trabalha), então
// cálculo, limite e descanso não mudam.
// Classe visual do dia: folga de troca (original de troca) separada de Cedido
// (cessão sem outro dia), com cor e legenda próprias (D43).
export function classeVisualDia(p) {
  if (!p) return "folga";
  if (p.tipo === "cedido" && p.movimentacaoTipo === "troca") return "trocado";
  return p.tipo;
}
// Os dois dias de uma troca levam o mesmo símbolo ⇄ abaixo da
// descrição do quadro, sem cópia no canto (D91).
export function ehDiaDeTroca(p) {
  return !!p && (p.tipo === "troca" ||
    (p.tipo === "cedido" && p.movimentacaoTipo === "troca"));
}
export function rotuloTipoDia(p) {
  if (!p) return "Folga";
  if (p.tipo === "cedido" && p.movimentacaoTipo === "troca") return "Folga";
  return { original: "Original", extra: "Extra", troca: "Troca", cedido: "Cedido" }[p.tipo] || "Folga";
}

// Só os conflitos da agenda, para a tela avisar antes de gravar e para
// mostrar o que já está incoerente nos dados guardados.
export function detectarConflitosAgenda(originais, movimentacoes) {
  return agendaEfetiva(originais, movimentacoes).conflitos;
}

// Impedimento de registro (D48): diferente de descanso e limite, que
// só alertam, troca para dia já de plantão não registra nada. Troca
// válida cede um dia da escala original (vira Folga com símbolo de troca) e pega
// um dia de folga para trabalhar (vira Troca; o cedido vira Folga com símbolo de troca). Dia já trabalhado como
// Extra ou Troca não pode ser o dia cedido nem o dia recebido, porque
// a cessão só vale sobre a escala original. A mesma conferência vale
// para cessão (só sobre original) e extra (só em dia de folga).
// Devolve o aviso simples para a tela, ou null quando pode registrar.
export function impedimentoMovimentacao(originais, movimentacoes, candidata) {
  const agenda = agendaEfetiva(originais, movimentacoes);
  const rotulo = (data) => rotuloTipoDia(agenda.get(data));
  const aposDobra = (data) => {
    const anterior = agenda.get(somarDias(data, -1));
    return anterior?.turno === "24h" && anterior.tipo !== "cedido";
  };
  for (const d of candidata?.dias || []) {
    if (!d || !dataValida(d.data)) return "Dia da movimentação inválido. Confira a data.";
    const atual = agenda.get(d.data);
    if (d.papel === "cedido") {
      if (!atual || atual.tipo !== "original") {
        return atual
          ? `Você já tem plantão nesse dia (${rotulo(d.data)}). Para trocar ou ceder, o dia a ceder precisa ser da sua escala original. Nada foi registrado.`
          : "O dia a ceder precisa ser um dia de plantão da sua escala original. Nada foi registrado.";
      }
    } else if (d.papel === "recebido" || d.papel === "extra") {
      if (atual && atual.tipo !== "cedido") {
        return `Você já tem plantão nesse dia (${rotulo(d.data)}). Escolha um dia de folga. Nada foi registrado.`;
      }
      if (atual?.tipo === "cedido") {
        return "Esse dia já foi cedido ou trocado. Escolha um dia de folga. Nada foi registrado.";
      }
      if (aposDobra(d.data)) {
        return "Esse dia é folga após dobra de 24h, já ocupado. Escolha outro dia. Nada foi registrado.";
      }
    }
  }
  const datas = (candidata?.dias || []).map((d) => d.data);
  if (new Set(datas).size !== datas.length) {
    return "Os dois dias da troca precisam ser diferentes. Nada foi registrado.";
  }
  return null;
}

// Dias de trabalho efetivo. Plantão 24h ocupa o dia de início e o seguinte.
export function diasDeTrabalho(agenda) {
  const trabalho = new Set();
  for (const [data, p] of agenda) {
    if (p.tipo === "cedido") continue;
    trabalho.add(data);
    if (p.turno === "24h") trabalho.add(somarDias(data, 1));
  }
  return trabalho;
}

// Mês em que a movimentação conta para o limite: o do dia cedido;
// troca histórica só com o dia recebido conhecido conta pelo recebido.
export function mesDeContagemMovimentacao(movimentacao) {
  const dia =
    (movimentacao?.dias || []).find((d) => d.papel === "cedido") ||
    (movimentacao?.dias || []).find((d) => d.papel === "recebido");
  return dia && dataValida(dia.data) ? dia.data.slice(0, 7) : null;
}

// Contador do limite: só trocas e dias cedidos pela pessoa, pelo mês do
// dia cedido (ver mesDeContagemMovimentacao), mesmo quando o dia
// recebido cai no mês seguinte. Extra nunca conta.
export function movimentacoesQueContam(movimentacoes, mes) {
  let total = 0;
  for (const m of movimentacoes || []) {
    if (!m || m.desfeita || m.tipo === "extra") continue;
    if (mesDeContagemMovimentacao(m) === mes) total += 1;
  }
  return total;
}

// Histórico agrupado por dia, recente primeiro. O dia do grupo é o
// dia principal da movimentação: o cedido na troca/cessão, o do extra,
// ou o recebido na troca histórica só com esse dia conhecido. Sem valor.
export function agruparHistoricoPorDia(movimentacoes) {
  const entradas = (movimentacoes || []).map((m, indice) => {
    const dias = (m?.dias || []).filter((d) => d && dataValida(d.data));
    const principal = dias.find((d) => d.papel === "cedido") ||
      dias.find((d) => d.papel === "extra") ||
      dias.find((d) => d.papel === "recebido") || dias[0];
    return principal ? { data: principal.data, movimentacao: m, indice } : null;
  }).filter(Boolean);
  entradas.sort((a, b) => b.data.localeCompare(a.data) || b.indice - a.indice);
  const grupos = [];
  for (const e of entradas) {
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.data === e.data) ultimo.movimentacoes.push(e.movimentacao);
    else grupos.push({ data: e.data, movimentacoes: [e.movimentacao] });
  }
  return grupos;
}

// Busca do histórico: tipo, colega, origem e datas, sem acento.
export function buscarHistorico(movimentacoes, termo) {
  const norm=(t)=>String(t??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const q=norm(termo).trim(); if(!q) return [...(movimentacoes||[])];
  const rot={extra:"extra",troca:"troca trocado",cessao:"cedido cessao"};
  return (movimentacoes||[]).filter(m=>norm([rot[m?.tipo]||m?.tipo,m?.colega,m?.origem,m?.desfeita?"desfeita":"",
    ...(m?.dias||[]).flatMap(d=>[d.data,d.data.split("-").reverse().join("/"),d.papel,d.turno])].join(" ")).includes(q));
}
export const HISTORICO_POR_PAGINA=20;
function inteiroNaFaixa(valor, padrao, min, max) {
  const n = Number(valor);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.trunc(n))) : padrao;
}

// Avaliação de descanso sobre a janela [inicio, fim]. Só alerta.
// Um padrão 2 trabalha / 1 folga repetido gera um alerta só: os alertas
// genéricos das sequências de 2 dias dentro do padrão não duplicam.
export function avaliarDescanso(trabalho, inicio, fim, ajustes) {
  const a = ajustesComPadrao(ajustes);
  const maxDias = inteiroNaFaixa(a.maxDiasSeguidos, 3, 1, 31);
  const folgaApos = inteiroNaFaixa(a.folgaAposMaximo, 2, 0, 31);
  const dias = diasEntre(inicio, fim);
  const seq = dias.map((d) => trabalho.has(d));
  const alertas = [];
  const padroes = [];
  if (a.evitarPadraoDoisUm) {
    for (let k = 0; k + 5 < dias.length; k++) {
      const p = seq.slice(k, k + 6);
      if (p[0] && p[1] && !p[2] && p[3] && p[4] && !p[5]) {
        padroes.push([k, k + 5]);
        alertas.push({
          nivel: "amarelo",
          datas: dias.slice(k, k + 6),
          texto: "Padrão cansativo: 2 dias de plantão, 1 de folga, 2 de plantão, 1 de folga.",
        });
        k += 5;
      }
    }
  }
  const dentroDePadrao = (i, j) => padroes.some(([x, y]) => i >= x && j - 1 <= y);
  let i = 0;
  while (i < dias.length) {
    if (!seq[i]) { i++; continue; }
    let j = i;
    while (j < dias.length && seq[j]) j++;
    const tamanho = j - i;
    let folga = 0;
    while (j + folga < dias.length && !seq[j + folga]) folga++;
    const folgaConhecida = j + folga < dias.length;
    if (tamanho > maxDias) {
      alertas.push({
        nivel: "vermelho",
        datas: dias.slice(i, j),
        texto: `Você ficaria ${tamanho} dias seguidos de plantão. O máximo combinado é ${maxDias}.`,
      });
    } else if (tamanho === maxDias && folgaConhecida && folga < folgaApos) {
      alertas.push({
        nivel: "vermelho",
        datas: dias.slice(i, j),
        texto: `Depois de ${tamanho} dias seguidos, a folga seria de só ${folga} dia(s). O combinado é folgar ${folgaApos}.`,
      });
    } else if (tamanho === 2 && dentroDePadrao(i, j)) {
      // Já coberto pelo alerta do padrão 2/1; não duplicar.
    } else if (a.evitarFolgaUnicaAposSequencia && tamanho >= 2 && folgaConhecida && folga === 1) {
      alertas.push({
        nivel: "amarelo",
        datas: dias.slice(i, j),
        texto: `Folga de só 1 dia depois de ${tamanho} dias seguidos de plantão.`,
      });
    } else if (tamanho >= 2 && tamanho < maxDias) {
      alertas.push({
        nivel: "amarelo",
        datas: dias.slice(i, j),
        texto: `${tamanho} dias seguidos de plantão.`,
      });
    }
    i = j;
  }
  const vistos = new Set();
  return alertas
    .filter((al) => {
      const chave = `${al.nivel}|${al.datas.join(",")}|${al.texto}`;
      if (vistos.has(chave)) return false;
      vistos.add(chave);
      return true;
    })
    .sort((x, y) => x.datas[0].localeCompare(y.datas[0]));
}

// Simula uma movimentação candidata sem gravar. Nunca impede; quem
// decide é a pessoa. Devolve:
// - alertas: só o que a candidata causa (descanso novo, limite,
//   conflito com dia ocupado e a regra do mês quando a troca cruza o mês);
// - alertasPreexistentes: o que já existia sem ela, para a tela não
//   culpar a candidata por alerta antigo;
// - conflitos: conflitos de agenda que a candidata geraria.
export function simular(originais, movimentacoes, candidata, ajustes) {
  const a = ajustesComPadrao(ajustes);
  const agendaBase = agendaEfetiva(originais, movimentacoes);
  const datas = (candidata?.dias || []).map((d) => d?.data).filter(dataValida).sort();
  if (!datas.length) {
    return {
      agenda: agendaBase,
      trabalho: diasDeTrabalho(agendaBase),
      alertas: [{ nivel: "vermelho", datas: [], texto: "Movimentação sem dia válido." }],
      alertasPreexistentes: [],
      conflitos: [],
      explicacaoLimite: null,
    };
  }
  const agenda = agendaEfetiva(originais, [...(movimentacoes || []), candidata]);
  const trabalho = diasDeTrabalho(agenda);
  const inicio = somarDias(datas[0], -10);
  const fim = somarDias(datas[datas.length - 1], 10);
  const perto = (al) => al.datas.some(
    (d) => d >= somarDias(datas[0], -3) && d <= somarDias(datas[datas.length - 1], 3));
  const chave = (al) => `${al.nivel}|${al.datas.join(",")}|${al.texto}`;
  const preexistentes = avaliarDescanso(diasDeTrabalho(agendaBase), inicio, fim, a).filter(perto);
  const chavesPre = new Set(preexistentes.map(chave));
  const alertas = avaliarDescanso(trabalho, inicio, fim, a)
    .filter(perto)
    .filter((al) => !chavesPre.has(chave(al)));

  const conflitos = agenda.conflitos.filter((c) => c.movimentacaoId === candidata.id);
  for (const c of conflitos) {
    alertas.push({ nivel: "vermelho", datas: [c.data], texto: c.texto, codigo: c.codigo });
  }

  let explicacaoLimite = null;
  if (candidata.tipo !== "extra") {
    const mes = mesDeContagemMovimentacao(candidata);
    const cedido = candidata.dias.find((d) => d.papel === "cedido");
    const recebido = candidata.dias.find((d) => d.papel === "recebido");
    if (mes) {
      explicacaoLimite = cedido
        ? `Para o limite, esta movimentação conta em ${mes} (mês do dia cedido), mesmo se o dia recebido cair em outro mês.`
        : `Para o limite, esta movimentação conta em ${mes} (mês do dia recebido, porque o dia cedido não foi registrado).`;
      if (cedido && recebido && cedido.data.slice(0, 7) !== recebido.data.slice(0, 7)) {
        alertas.push({ nivel: "amarelo", datas: [cedido.data, recebido.data], texto: explicacaoLimite });
      }
      const limite = inteiroNaFaixa(a.limiteMovimentacoesMes, 3, 0, 31);
      const total = movimentacoesQueContam([...(movimentacoes || []), candidata], mes);
      if (total > limite) {
        alertas.push({
          nivel: "vermelho",
          datas: [cedido?.data || recebido?.data],
          texto: `Isso passaria do limite: ${total} movimentações em ${mes} (máximo ${limite}). Extra não conta; troca e dia cedido contam. ${explicacaoLimite}`,
        });
      }
    }
  }
  return { agenda, trabalho, alertas, alertasPreexistentes: preexistentes, conflitos, explicacaoLimite };
}

// Categoria de valor do dia: "semana" | "fds" | "feriado".
// Feriado em dia de semana vale como fim de semana conforme a regra da
// camada (nacional/estadual padrão sim, municipal padrão não), sem dobrar
// quando já é fim de semana.
export function categoriaDoDia(data, ajustes) {
  const a = ajustesComPadrao(ajustes);
  if (!dataValida(data)) return "semana";
  const dow = new Date(data + "T12:00:00Z").getUTCDay();
  const fds = dow === 0 || dow === 6;
  if (fds) return "fds";
  const feriado = feriadoNaData(data, a);
  if (!feriado) return "semana";
  const comoFds = {
    nacional: a.feriadoNacionalComoFds !== false,
    estadual: a.feriadoEstadualComoFds !== false,
    municipal: a.feriadoMunicipalComoFds === true,
  };
  return comoFds[feriado.camada] ? "feriado" : "semana";
}

// "HH:MM" válido vira minutos do dia; qualquer outra coisa vira null.
export function minutosDoHorario(horario) {
  if (typeof horario !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(horario)) return null;
  const [h, m] = horario.split(":").map(Number);
  return h * 60 + m;
}

// Duração em minutos de um período que pode cruzar a meia-noite.
// Início igual ao fim é configuração inválida (null), não 24h.
function duracaoPeriodoMinutos(inicio, fim) {
  const i = minutosDoHorario(inicio);
  const f = minutosDoHorario(fim);
  if (i === null || f === null || i === f) return null;
  return f > i ? f - i : f + 24 * 60 - i;
}

// Horas diurnas e noturnas de um turno, pelos horários configurados.
// O 24h soma 24h: a parte diurna é a duração do período diurno e o
// restante é noturno. Horário ou turno inválido devolve
// { diurnas: null, noturnas: null, invalido: true, erros } em vez de
// número silenciosamente errado.
export function horasDoTurno(turno, ajustes) {
  const a = ajustesComPadrao(ajustes);
  const diurnoMin = duracaoPeriodoMinutos(a.inicioDiurno, a.fimDiurno);
  const noturnoMin = duracaoPeriodoMinutos(a.inicioNoturno, a.fimNoturno);
  const erros = [];
  if (diurnoMin === null) erros.push("Horário diurno inválido nos Ajustes (início e fim precisam ser horas válidas e diferentes).");
  if (noturnoMin === null) erros.push("Horário noturno inválido nos Ajustes (início e fim precisam ser horas válidas e diferentes).");
  if (!["diurno", "noturno", "24h"].includes(turno)) erros.push(`Turno inválido: ${String(turno)}.`);
  if (erros.length) return { diurnas: null, noturnas: null, invalido: true, erros };
  if (turno === "noturno") return { diurnas: 0, noturnas: noturnoMin / 60, invalido: false, erros: [] };
  if (turno === "24h") {
    return { diurnas: diurnoMin / 60, noturnas: (24 * 60 - diurnoMin) / 60, invalido: false, erros: [] };
  }
  return { diurnas: diurnoMin / 60, noturnas: 0, invalido: false, erros: [] };
}

// Intervalo real do turno em minutos absolutos (UTC só como régua de
// calendário, sem fuso): diurno/noturno duram o período configurado,
// cruzando a meia-noite quando o fim é menor que o início; 24h dura
// 24h a partir do início diurno. null quando horário/turno é inválido.
export function intervaloDoTurno(data, turno, ajustes) {
  const a = ajustesComPadrao(ajustes);
  if (!dataValida(data) || horasDoTurno(turno, a).invalido) return null;
  const base = Date.parse(data + "T00:00:00Z") / 60000;
  if (turno === "noturno") {
    const inicio = base + minutosDoHorario(a.inicioNoturno);
    return { inicioMin: inicio, fimMin: inicio + duracaoPeriodoMinutos(a.inicioNoturno, a.fimNoturno) };
  }
  const inicio = base + minutosDoHorario(a.inicioDiurno);
  const duracao = turno === "24h" ? 24 * 60 : duracaoPeriodoMinutos(a.inicioDiurno, a.fimDiurno);
  return { inicioMin: inicio, fimMin: inicio + duracao };
}

// Janela da folha que contém uma data de referência.
// Decisão: quem manda é o dia de início. A janela vai do início deste
// ciclo até a véspera do início do ciclo seguinte, então toda data cai
// em exatamente uma janela (inclusive fevereiro e dias 29 a 31, com o
// início aparado ao último dia do mês curto) e anterior/seguinte
// (véspera do início / dia depois do fim) sempre avançam. O dia de fim
// configurado é o fim nominal: quando ele não fecha a conta (ex.:
// início 25 e fim 20, que deixaria 21 a 24 fora de qualquer janela),
// o fim efetivo se ajusta e fimAjustado vem true para a tela explicar.
export function janelaDaFolha(dataRef, ajustes) {
  const a = ajustesComPadrao(ajustes);
  if (!dataValida(dataRef)) throw new Error("Data de referência inválida para a janela da folha.");
  const ini = inteiroNaFaixa(a.janelaInicioDia, 21, 1, 31);
  const fimConfigurado = inteiroNaFaixa(a.janelaFimDia, 20, 1, 31);
  const [ano, mes] = dataRef.split("-").map(Number);
  const ultimoDia = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  const fmt = (y, m, d) =>
    `${y}-${String(m).padStart(2, "0")}-${String(Math.min(d, ultimoDia(y, m))).padStart(2, "0")}`;
  const inicioDoCiclo = (y, m) => fmt(y, m, ini);
  let y = ano, m = mes;
  if (dataRef < inicioDoCiclo(y, m)) {
    m = m === 1 ? 12 : m - 1;
    y = m === 12 ? y - 1 : y;
  }
  const inicio = inicioDoCiclo(y, m);
  const mSeg = m === 12 ? 1 : m + 1;
  const ySeg = m === 12 ? y + 1 : y;
  const fim = somarDias(inicioDoCiclo(ySeg, mSeg), -1);
  const fimNominal = ini <= fimConfigurado ? fmt(y, m, fimConfigurado) : fmt(ySeg, mSeg, fimConfigurado);
  return {
    inicio,
    fim,
    inicioDiaConfigurado: ini,
    fimDiaConfigurado: fimConfigurado,
    fimAjustado: fim !== fimNominal,
  };
}

function dentroDoPeriodoDiurno(minutoDoDia, a) {
  const i = minutosDoHorario(a.inicioDiurno);
  const f = minutosDoHorario(a.fimDiurno);
  return i < f ? minutoDoDia >= i && minutoDoDia < f : minutoDoDia >= i || minutoDoDia < f;
}

// Previsão bruta da janela: horas e valor por categoria, com rateio
// pela data e hora reais de cada trecho do plantão. Noturno de sexta
// para sábado paga a parte de sábado como fim de semana; o trecho de
// um 24h que cai depois do fim da janela fica para a janela seguinte
// (e o trecho de plantão da véspera que entra na janela conta aqui).
// Valor da hora ausente, inválida (negativa, não numérica) ou horário inválido
// nunca viram total silencioso: totalCentavos vem null e as bandeiras
// temTaxaFaltando / temTaxaInvalida / temHorarioInvalido e erros dizem
// o motivo. Sem valor da hora preenchido, a tela mostra só as horas.
export function previsaoDaJanela(originais, movimentacoes, ajustes, dataRef) {
  const a = ajustesComPadrao(ajustes);
  const janela = janelaDaFolha(dataRef, a);
  const agenda = agendaEfetiva(originais, movimentacoes);
  const categorias = {
    diurnaSemana: { horas: 0, taxaCentavos: a.taxaDiurnaSemanaCentavos },
    diurnaFds: { horas: 0, taxaCentavos: a.taxaDiurnaFdsCentavos },
    noturnaSemana: { horas: 0, taxaCentavos: a.taxaNoturnaSemanaCentavos },
    noturnaFds: { horas: 0, taxaCentavos: a.taxaNoturnaFdsCentavos },
  };
  const janelaInicioMin = Date.parse(janela.inicio + "T00:00:00Z") / 60000;
  const janelaFimMin = Date.parse(somarDias(janela.fim, 1) + "T00:00:00Z") / 60000;
  const erros = [];
  let plantoes = 0;
  for (const [data, p] of agenda) {
    if (p.tipo === "cedido") continue;
    const intervalo = intervaloDoTurno(data, p.turno, a);
    if (!intervalo) {
      if (data >= somarDias(janela.inicio, -1) && data <= janela.fim) {
        erros.push(...horasDoTurno(p.turno, a).erros);
      }
      continue;
    }
    let cur = Math.max(intervalo.inicioMin, janelaInicioMin);
    const limite = Math.min(intervalo.fimMin, janelaFimMin);
    if (cur >= limite) continue;
    plantoes += 1;
    while (cur < limite) {
      const minutoDoDia = ((cur % 1440) + 1440) % 1440;
      const dataTrecho = new Date(cur * 60000).toISOString().slice(0, 10);
      // Próxima fronteira: meia-noite ou virada do período diurno.
      let proxima = cur - minutoDoDia + 1440;
      for (const fronteira of [minutosDoHorario(a.inicioDiurno), minutosDoHorario(a.fimDiurno)]) {
        let candidata = cur - minutoDoDia + fronteira;
        if (candidata <= cur) candidata += 1440;
        if (candidata < proxima) proxima = candidata;
      }
      const fimTrecho = Math.min(proxima, limite);
      const cat = categoriaDoDia(dataTrecho, a);
      const fds = cat === "fds" || cat === "feriado";
      const diurna = dentroDoPeriodoDiurno(minutoDoDia, a);
      const chave = diurna
        ? (fds ? "diurnaFds" : "diurnaSemana")
        : (fds ? "noturnaFds" : "noturnaSemana");
      categorias[chave].horas += (fimTrecho - cur) / 60;
      cur = fimTrecho;
    }
  }
  let totalCentavos = 0;
  let temTaxaFaltando = false;
  let temTaxaInvalida = false;
  for (const c of Object.values(categorias)) {
    c.horas = Math.round(c.horas * 10000) / 10000;
    const taxa = c.taxaCentavos;
    if (taxa === null || taxa === undefined) {
      c.valorCentavos = null;
      if (c.horas > 0) temTaxaFaltando = true;
    } else if (typeof taxa !== "number" || !Number.isFinite(taxa) || taxa < 0) {
      c.taxaCentavos = null;
      c.taxaInvalida = true;
      c.valorCentavos = null;
      if (c.horas > 0) {
        temTaxaInvalida = true;
        temTaxaFaltando = true;
      }
    } else {
      c.valorCentavos = Math.round(c.horas * taxa);
      totalCentavos += c.valorCentavos;
    }
  }
  const temHorarioInvalido = erros.length > 0;
  if (temTaxaInvalida) erros.push("Há valor da hora inválido nos Ajustes (negativo ou não numérico); corrija para fechar a previsão.");
  if (temHorarioInvalido) erros.push("Há horário ou turno inválido; a previsão não fecha até corrigir nos Ajustes.");
  const incompleto = temTaxaFaltando || temTaxaInvalida || temHorarioInvalido;
  return {
    janela,
    plantoes,
    categorias,
    totalCentavos: incompleto ? null : totalCentavos,
    temTaxaFaltando,
    temTaxaInvalida,
    temHorarioInvalido,
    erros: [...new Set(erros)],
    conflitos: agenda.conflitos,
  };
}


// IRRF pela tabela progressiva mensal oficial (D108). Fontes:
// IN RFB 1.500/2014 atualizada (tabela de maio/2025) e Lei
// 9.250/1995 art. 3º-A, incluído pela Lei 15.270/2025 (redução
// a partir de janeiro/2026). Base do demonstrativo: bruto menos
// INSS e dependentes; desconto simplificado só se configurado e
// mais benéfico. Tabela pública oficial, nenhum dado pessoal.
const TABELAS_IRRF = [
  { desde: "2024-02", descontoSimplificadoCentavos: 56480, faixas: [
    [225920, 0, 0], [282665, 7.5, 16944], [375105, 15, 38144],
    [466468, 22.5, 66277], [Infinity, 27.5, 89600]] },
  { desde: "2025-05", descontoSimplificadoCentavos: 60720, faixas: [
    [242880, 0, 0], [282665, 7.5, 18216], [375105, 15, 39416],
    [466468, 22.5, 67549], [Infinity, 27.5, 90873]] },
];
export function calcularIRRF(brutoCentavos, inssCentavos, opcoes = {}) {
  if (!Number.isFinite(brutoCentavos) || !Number.isFinite(inssCentavos)) return null;
  const competencia = String(opcoes.competencia || "2026-01").slice(0, 7);
  const tabela = [...TABELAS_IRRF].reverse().find((t) => competencia >= t.desde) || TABELAS_IRRF[0];
  const dependentes = Math.max(0, Math.floor(Number(opcoes.dependentes) || 0));
  const imposto = (base) => {
    const faixa = tabela.faixas.find(([limite]) => base <= limite);
    return Math.max(0, Math.round(base * faixa[1] / 100) - faixa[2]);
  };
  const baseLegal = Math.max(0, brutoCentavos - inssCentavos - dependentes * 18959);
  let baseCentavos = baseLegal, valorCentavos = imposto(baseLegal), simplificado = false;
  if (opcoes.descontoSimplificado) {
    const baseSimplificada = Math.max(0, brutoCentavos - tabela.descontoSimplificadoCentavos);
    const valorSimplificado = imposto(baseSimplificada);
    if (valorSimplificado < valorCentavos) {
      baseCentavos = baseSimplificada; valorCentavos = valorSimplificado; simplificado = true;
    }
  }
  let reducaoCentavos = 0;
  if (competencia >= "2026-01" && valorCentavos > 0) {
    if (brutoCentavos <= 500000) reducaoCentavos = Math.min(valorCentavos, 31289);
    else if (brutoCentavos <= 735000)
      reducaoCentavos = Math.min(valorCentavos, Math.max(0, Math.round(97862 - 0.133145 * brutoCentavos)));
    valorCentavos -= reducaoCentavos;
  }
  const faixa = tabela.faixas.find(([limite]) => baseCentavos <= limite);
  return { valorCentavos, baseCentavos, aliquota: faixa[1], simplificado, reducaoCentavos, competencia };
}

// Líquido previsto só com desconto configurado pela pessoa (D80).
// Percentual incide sobre o bruto ou sobre o saldo após o primeiro
// desconto ativo; fixo é valor da janela. "saldo" é nome antigo da
// mesma base e continua aceito, para configuração já gravada não
// mudar de base em silêncio.
// Sem desconto ativo, líquido vem null: nunca inventar percentual.
export function previsaoLiquida(brutoCentavos, ajustes, competencia) {
  const a = ajustesComPadrao(ajustes);
  const lista = Array.isArray(a.descontosFolha) ? a.descontosFolha : [];
  const itens = [], erros = [];
  let saldoCentavos = brutoCentavos;
  let saldoAposPrimeiroCentavos = null;
  for (const d of lista) {
    if (!d || d.ativo === false) continue;
    const nome = String(d.nome || "Desconto").trim() || "Desconto";
    if (d.tipo === "irrf") {
      if (saldoAposPrimeiroCentavos === null && brutoCentavos !== null)
        erros.push(`Desconto "${nome}" é IRRF e precisa do INSS como primeiro desconto ativo.`);
      const inssCentavos = brutoCentavos === null || saldoAposPrimeiroCentavos === null
        ? null : brutoCentavos - saldoAposPrimeiroCentavos;
      const r = inssCentavos === null ? null : calcularIRRF(brutoCentavos, inssCentavos,
        { competencia, dependentes: d.dependentes, descontoSimplificado: d.descontoSimplificado });
      const valor = r ? r.valorCentavos : null;
      itens.push({ nome, tipo: "irrf", valorCentavos: valor,
        base: r ? `tabela oficial, base ${formatarReais(r.baseCentavos)} (bruto menos INSS${r.simplificado ? ", desconto simplificado" : ""})${r.reducaoCentavos ? ", com redução de 2026" : ""}` : "tabela oficial sobre bruto menos INSS" });
      if (saldoCentavos !== null && valor !== null) saldoCentavos -= valor;
      if (saldoAposPrimeiroCentavos === null) saldoAposPrimeiroCentavos = saldoCentavos;
    } else if (d.tipo === "fixo") {
      if (!Number.isFinite(d.valorCentavos) || d.valorCentavos < 0) { erros.push(`Desconto "${nome}" inválido nos Ajustes.`); continue; }
      const valor = Math.round(d.valorCentavos);
      itens.push({ nome, tipo: "fixo", valorCentavos: valor, base: "valor fixo da folha" });
      if (saldoCentavos !== null) saldoCentavos -= valor;
      if (saldoAposPrimeiroCentavos === null) saldoAposPrimeiroCentavos = saldoCentavos;
    } else {
      if (!Number.isFinite(d.percentual) || d.percentual < 0 || d.percentual > 100) { erros.push(`Desconto "${nome}" inválido nos Ajustes.`); continue; }
      const sobreSaldo = d.baseCalculo === "apos_primeiro" || d.baseCalculo === "saldo";
      const baseCentavos = sobreSaldo ? saldoAposPrimeiroCentavos : brutoCentavos;
      if (sobreSaldo && baseCentavos === null && brutoCentavos !== null)
        erros.push(`Desconto "${nome}" usa saldo após o primeiro desconto, mas não há desconto anterior ativo.`);
      const valor = baseCentavos === null ? null : Math.round(baseCentavos * d.percentual / 100);
      itens.push({ nome, tipo: "percentual", percentual: d.percentual, baseCalculo: sobreSaldo ? "apos_primeiro" : "bruto",
        valorCentavos: valor,
        base: `${String(d.percentual).replace(".", ",")}% ${sobreSaldo ? "do saldo após o primeiro desconto" : "do bruto previsto"}` });
      if (saldoCentavos !== null && valor !== null) saldoCentavos -= valor;
      if (saldoAposPrimeiroCentavos === null) saldoAposPrimeiroCentavos = saldoCentavos;
    }
  }
  const totalDescontosCentavos = brutoCentavos === null || erros.length ? null
    : itens.reduce((t, i) => t + i.valorCentavos, 0);
  return { itens, erros, totalDescontosCentavos,
    liquidoCentavos: totalDescontosCentavos === null || !itens.length ? null
      : Math.max(0, brutoCentavos - totalDescontosCentavos),
    configurado: itens.length > 0 };
}

export function formatarReais(centavos) {
  if (typeof centavos !== "number" || !Number.isFinite(centavos)) return "—";
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
