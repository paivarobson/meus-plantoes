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

import { feriadoNaData, somarDias } from "./feriados.js";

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
  // Previsão de valores: taxas brutas por hora, em centavos.
  // Nascem em branco (null): sem taxa, a tela mostra só as horas.
  taxaDiurnaSemanaCentavos: null,
  taxaDiurnaFdsCentavos: null,
  taxaNoturnaSemanaCentavos: null,
  taxaNoturnaFdsCentavos: null,
  // Janela da folha: padrão dia 21 de um mês ao dia 20 do seguinte.
  janelaInicioDia: 21,
  janelaFimDia: 20,
  visaoCalendario: "mes", // "mes" | "linha_do_tempo"
  projecaoLigada: true, // mês futuro sem escala: trabalha 1, folga 2
  backupAutomaticoDrive: false,
  ultimoBackupDrive: "",
};

export function ajustesComPadrao(ajustes) {
  const a = { ...AJUSTES_PADRAO, ...(ajustes || {}) };
  a.feriadosCamadas = { ...AJUSTES_PADRAO.feriadosCamadas, ...((ajustes || {}).feriadosCamadas || {}) };
  return a;
}

export function diasEntre(inicio, fim) {
  const out = [];
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) out.push(d);
  return out;
}

// Agenda efetiva: Map data -> { tipo, turno, movimentacaoId? }
// tipo: "original" | "extra" | "troca" | "cedido".
// A original continua existindo por baixo; o dia cedido só muda de tipo.
export function agendaEfetiva(originais, movimentacoes) {
  const agenda = new Map();
  for (const p of originais || []) {
    agenda.set(p.data, { tipo: "original", turno: p.turno || "diurno" });
  }
  for (const m of movimentacoes || []) {
    if (m.desfeita) continue;
    for (const d of m.dias || []) {
      if (d.papel === "cedido") {
        const atual = agenda.get(d.data);
        agenda.set(d.data, {
          tipo: "cedido",
          turno: atual ? atual.turno : d.turno || "diurno",
          movimentacaoId: m.id,
        });
      } else {
        agenda.set(d.data, {
          tipo: d.papel === "extra" ? "extra" : "troca",
          turno: d.turno || "diurno",
          movimentacaoId: m.id,
        });
      }
    }
  }
  return agenda;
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

// Contador do limite: só trocas e dias cedidos pela pessoa, pelo mês do
// dia movimentado. Troca histórica só com o dia recebido conhecido conta
// pelo mês do dia recebido. Extra nunca conta.
export function movimentacoesQueContam(movimentacoes, mes) {
  let total = 0;
  for (const m of movimentacoes || []) {
    if (m.desfeita || m.tipo === "extra") continue;
    const dia =
      (m.dias || []).find((d) => d.papel === "cedido") ||
      (m.dias || []).find((d) => d.papel === "recebido");
    if (dia && dia.data.startsWith(mes)) total += 1;
  }
  return total;
}

// Avaliação de descanso sobre a janela [inicio, fim]. Só alerta.
export function avaliarDescanso(trabalho, inicio, fim, ajustes) {
  const a = ajustesComPadrao(ajustes);
  const dias = diasEntre(inicio, fim);
  const seq = dias.map((d) => trabalho.has(d));
  const alertas = [];
  let i = 0;
  while (i < dias.length) {
    if (!seq[i]) { i++; continue; }
    let j = i;
    while (j < dias.length && seq[j]) j++;
    const tamanho = j - i;
    let folga = 0;
    while (j + folga < dias.length && !seq[j + folga]) folga++;
    const folgaConhecida = j + folga < dias.length;
    if (tamanho > a.maxDiasSeguidos) {
      alertas.push({
        nivel: "vermelho",
        datas: dias.slice(i, j),
        texto: `Você ficaria ${tamanho} dias seguidos de plantão. O máximo combinado é ${a.maxDiasSeguidos}.`,
      });
    } else if (tamanho === a.maxDiasSeguidos && folgaConhecida && folga < a.folgaAposMaximo) {
      alertas.push({
        nivel: "vermelho",
        datas: dias.slice(i, j),
        texto: `Depois de ${tamanho} dias seguidos, a folga seria de só ${folga} dia(s). O combinado é folgar ${a.folgaAposMaximo}.`,
      });
    } else if (a.evitarFolgaUnicaAposSequencia && tamanho >= 2 && folgaConhecida && folga === 1) {
      alertas.push({
        nivel: "amarelo",
        datas: dias.slice(i, j),
        texto: `Folga de só 1 dia depois de ${tamanho} dias seguidos de plantão.`,
      });
    } else if (tamanho >= 2 && tamanho < a.maxDiasSeguidos) {
      alertas.push({
        nivel: "amarelo",
        datas: dias.slice(i, j),
        texto: `${tamanho} dias seguidos de plantão.`,
      });
    }
    i = j;
  }
  if (a.evitarPadraoDoisUm) {
    for (let k = 0; k + 5 < dias.length; k++) {
      const p = seq.slice(k, k + 6);
      if (p[0] && p[1] && !p[2] && p[3] && p[4] && !p[5]) {
        alertas.push({
          nivel: "amarelo",
          datas: dias.slice(k, k + 6),
          texto: "Padrão cansativo: 2 dias de plantão, 1 de folga, 2 de plantão, 1 de folga.",
        });
        k += 5;
      }
    }
  }
  return alertas;
}

// Simula uma movimentação candidata sem gravar: devolve os alertas de
// descanso e de limite que ela geraria. Nunca impede; quem decide é a pessoa.
export function simular(originais, movimentacoes, candidata, ajustes) {
  const a = ajustesComPadrao(ajustes);
  const agenda = agendaEfetiva(originais, [...(movimentacoes || []), candidata]);
  const trabalho = diasDeTrabalho(agenda);
  const datas = candidata.dias.map((d) => d.data).sort();
  const inicio = somarDias(datas[0], -10);
  const fim = somarDias(datas[datas.length - 1], 10);
  const alertas = avaliarDescanso(trabalho, inicio, fim, a).filter((al) =>
    al.datas.some((d) => d >= somarDias(datas[0], -3) && d <= somarDias(datas[datas.length - 1], 3)),
  );
  if (candidata.tipo !== "extra") {
    const dia =
      candidata.dias.find((d) => d.papel === "cedido") ||
      candidata.dias.find((d) => d.papel === "recebido");
    if (dia) {
      const mes = dia.data.slice(0, 7);
      const total = movimentacoesQueContam([...(movimentacoes || []), candidata], mes);
      if (total > a.limiteMovimentacoesMes) {
        alertas.push({
          nivel: "vermelho",
          datas: [dia.data],
          texto: `Isso passaria do limite: ${total} movimentações em ${mes} (máximo ${a.limiteMovimentacoesMes}). Extra não conta; troca e dia cedido contam.`,
        });
      }
    }
  }
  return { agenda, trabalho, alertas };
}

// Categoria de valor do dia: "semana" | "fds" | "feriado".
// Feriado em dia de semana vale como fim de semana conforme a regra da
// camada (nacional/estadual padrão sim, municipal padrão não), sem dobrar
// quando já é fim de semana.
export function categoriaDoDia(data, ajustes) {
  const a = ajustesComPadrao(ajustes);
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

function horasEntre(inicio, fim) {
  const [hi, mi] = inicio.split(":").map(Number);
  const [hf, mf] = fim.split(":").map(Number);
  let minutos = hf * 60 + mf - (hi * 60 + mi);
  if (minutos <= 0) minutos += 24 * 60;
  return minutos / 60;
}

// Horas diurnas e noturnas de um turno, pelos horários configurados.
export function horasDoTurno(turno, ajustes) {
  const a = ajustesComPadrao(ajustes);
  const diurnas = horasEntre(a.inicioDiurno, a.fimDiurno);
  const noturnas = horasEntre(a.inicioNoturno, a.fimNoturno);
  if (turno === "noturno") return { diurnas: 0, noturnas };
  if (turno === "24h") return { diurnas, noturnas };
  return { diurnas, noturnas: 0 };
}

// Janela da folha que contém uma data de referência.
// Padrão 21 a 20: de 21/12 a 20/01, por exemplo. Se inicio <= fim,
// a janela é dentro do mesmo mês (ex.: 1 a 30).
export function janelaDaFolha(dataRef, ajustes) {
  const a = ajustesComPadrao(ajustes);
  const ini = Math.min(31, Math.max(1, a.janelaInicioDia || 21));
  const fim = Math.min(31, Math.max(1, a.janelaFimDia || 20));
  const [ano, mes, dia] = dataRef.split("-").map(Number);
  const fmt = (y, m, d) => {
    const ultimo = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return `${y}-${String(m).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
  };
  if (ini <= fim) {
    if (dia >= ini && dia <= fim) return { inicio: fmt(ano, mes, ini), fim: fmt(ano, mes, fim) };
    if (dia < ini) {
      const m = mes === 1 ? 12 : mes - 1;
      const y = mes === 1 ? ano - 1 : ano;
      return { inicio: fmt(y, m, ini), fim: fmt(y, m, fim) };
    }
    const m = mes === 12 ? 1 : mes + 1;
    const y = mes === 12 ? ano + 1 : ano;
    return { inicio: fmt(y, m, ini), fim: fmt(y, m, fim) };
  }
  if (dia >= ini) {
    const m = mes === 12 ? 1 : mes + 1;
    const y = mes === 12 ? ano + 1 : ano;
    return { inicio: fmt(ano, mes, ini), fim: fmt(y, m, fim) };
  }
  const m = mes === 1 ? 12 : mes - 1;
  const y = mes === 1 ? ano - 1 : ano;
  return { inicio: fmt(y, m, ini), fim: fmt(ano, mes, fim) };
}

// Previsão bruta da janela: horas e valor por categoria.
// Sem taxa preenchida, valor vem null (a tela mostra só as horas).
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
  let plantoes = 0;
  for (const [data, p] of agenda) {
    if (p.tipo === "cedido" || data < janela.inicio || data > janela.fim) continue;
    plantoes += 1;
    const cat = categoriaDoDia(data, a);
    const fds = cat === "fds" || cat === "feriado";
    const h = horasDoTurno(p.turno, a);
    categorias[fds ? "diurnaFds" : "diurnaSemana"].horas += h.diurnas;
    categorias[fds ? "noturnaFds" : "noturnaSemana"].horas += h.noturnas;
  }
  let totalCentavos = 0;
  let temTaxaFaltando = false;
  for (const c of Object.values(categorias)) {
    if (c.horas > 0 && (c.taxaCentavos === null || c.taxaCentavos === undefined)) {
      c.valorCentavos = null;
      temTaxaFaltando = true;
    } else {
      c.valorCentavos = Math.round(c.horas * (c.taxaCentavos || 0));
      totalCentavos += c.valorCentavos;
    }
  }
  return { janela, plantoes, categorias, totalCentavos, temTaxaFaltando };
}

export function formatarReais(centavos) {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
