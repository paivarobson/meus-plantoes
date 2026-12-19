// Funções puras de paridade com o miniapp: exportação .ics, conferência
// do demonstrativo e auditoria encadeada. Sem DOM e sem rede, para os
// testes cobrirem a mesma lógica da tela.

import { agendaEfetiva, ajustesComPadrao, previsaoDaJanela, simular, somarDias } from "./regras.js";

// ---------- exportação .ics ----------

function escaparIcs(texto) {
  return String(texto ?? "")
    .replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function carimboIcs(iso) {
  return iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

// Horário local flutuante (sem fuso), como o calendário do celular lê.
function dataHoraIcs(data, hora) {
  return data.replace(/-/g, "") + "T" + hora.replace(":", "") + "00";
}

const ROTULO_ICS = {
  original: "Plantão",
  extra: "Plantão extra",
  troca: "Plantão (troca)",
};

// Gera o .ics dos plantões efetivos (cedido não entra). Turno 24h
// termina às 7h do dia seguinte, pelo horário noturno configurado.
export function gerarIcs(originais, movimentacoes, ajustes, agoraIso) {
  const a = ajustesComPadrao(ajustes);
  const agenda = agendaEfetiva(originais, movimentacoes);
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Meus Plantoes//PT-BR",
    "CALSCALE:GREGORIAN",
  ];
  const datas = [...agenda.keys()].sort();
  for (const data of datas) {
    const p = agenda.get(data);
    if (p.tipo === "cedido") continue;
    let inicio, fimData = data, fim;
    if (p.turno === "noturno") {
      inicio = a.inicioNoturno; fim = a.fimNoturno; fimData = somarDias(data, 1);
    } else if (p.turno === "24h") {
      inicio = a.inicioDiurno; fim = a.fimNoturno; fimData = somarDias(data, 1);
    } else {
      inicio = a.inicioDiurno; fim = a.fimDiurno;
    }
    linhas.push(
      "BEGIN:VEVENT",
      `UID:${data}-${p.tipo}-${p.turno}@meus-plantoes`,
      `DTSTAMP:${carimboIcs(agoraIso)}`,
      `DTSTART:${dataHoraIcs(data, inicio)}`,
      `DTEND:${dataHoraIcs(fimData, fim)}`,
      `SUMMARY:${escaparIcs(ROTULO_ICS[p.tipo] || "Plantão")}`,
      "END:VEVENT",
    );
  }
  linhas.push("END:VCALENDAR");
  return linhas.join("\r\n") + "\r\n";
}

// ---------- conferência do demonstrativo ----------

// Compara as horas digitadas do demonstrativo com a previsão da janela.
// digitadas: { diurnaSemana, diurnaFds, noturnaSemana, noturnaFds } em horas.
export function conferirDemonstrativo(originais, movimentacoes, ajustes, dataRef, digitadas) {
  const prev = previsaoDaJanela(originais, movimentacoes, ajustes, dataRef);
  const chaves = ["diurnaSemana", "diurnaFds", "noturnaSemana", "noturnaFds"];
  const categorias = {};
  let confere = true;
  let diferencaValorCentavos = 0;
  let temTaxaFaltando = false;
  for (const chave of chaves) {
    const esperado = prev.categorias[chave].horas;
    const digitado = Number(digitadas?.[chave]) || 0;
    const diferencaHoras = Math.round((digitado - esperado) * 100) / 100;
    if (diferencaHoras !== 0) confere = false;
    const taxa = prev.categorias[chave].taxaCentavos;
    let diferencaValor = null;
    if (taxa === null || taxa === undefined) {
      if (diferencaHoras !== 0) temTaxaFaltando = true;
    } else {
      diferencaValor = Math.round(diferencaHoras * taxa);
      diferencaValorCentavos += diferencaValor;
    }
    categorias[chave] = { esperado, digitado, diferencaHoras, diferencaValorCentavos: diferencaValor };
  }
  return {
    janela: prev.janela,
    plantoes: prev.plantoes,
    categorias,
    confere,
    diferencaValorCentavos: temTaxaFaltando ? null : diferencaValorCentavos,
  };
}

// ---------- auditoria encadeada ----------

// Hash síncrono (cyrb53 em duas sementes) sobre o evento e o hash
// anterior: alterar um evento antigo quebra a verificação da cadeia.
function hashTexto(texto) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}

export function hashEvento(evento, anterior) {
  return hashTexto([anterior, evento.id, evento.em, evento.acao, evento.detalhe].join("|"));
}

// Devolve a lista nova com o evento encadeado ao último. Append-only:
// nada aqui edita nem apaga evento anterior.
export function registrarEventoAuditoria(auditoria, evento) {
  const lista = Array.isArray(auditoria) ? auditoria : [];
  const anterior = lista.length ? lista[lista.length - 1].hash : "inicio";
  const completo = { ...evento, anterior };
  completo.hash = hashEvento(completo, anterior);
  return [...lista, completo];
}

export function verificarAuditoria(auditoria) {
  const lista = Array.isArray(auditoria) ? auditoria : [];
  let anterior = "inicio";
  for (let i = 0; i < lista.length; i++) {
    const e = lista[i];
    if (e.anterior !== anterior || e.hash !== hashEvento(e, anterior)) {
      return { integra: false, eventos: lista.length, quebrouEm: i };
    }
    anterior = e.hash;
  }
  return { integra: true, eventos: lista.length, quebrouEm: null };
}

// ---------- sugestão de dias vizinhos ----------

function pontuar(alertas) {
  return alertas.reduce((s, al) => s + (al.nivel === "vermelho" ? 3 : 1), 0);
}

// Para extra e para o dia recebido da troca, testa os dias vizinhos
// (até 3 para cada lado) e devolve os que geram menos alertas que o
// dia escolhido. Dia já trabalhado não é sugerido.
export function sugerirDiasVizinhos(originais, movimentacoes, candidata, ajustes) {
  const papelAlvo = candidata.tipo === "extra" ? "extra" : "recebido";
  const diaAlvo = candidata.dias.find((d) => d.papel === papelAlvo);
  if (!diaAlvo) return [];
  const atual = pontuar(simular(originais, movimentacoes, candidata, ajustes).alertas);
  if (atual === 0) return [];
  const agenda = agendaEfetiva(originais, movimentacoes);
  const sugestoes = [];
  for (const delta of [-3, -2, -1, 1, 2, 3]) {
    const novaData = somarDias(diaAlvo.data, delta);
    const existente = agenda.get(novaData);
    if (existente && existente.tipo !== "cedido") continue;
    if (candidata.dias.some((d) => d.data === novaData)) continue;
    const variante = {
      ...candidata,
      dias: candidata.dias.map((d) => (d === diaAlvo ? { ...d, data: novaData } : d)),
    };
    const { alertas } = simular(originais, movimentacoes, variante, ajustes);
    const pontos = pontuar(alertas);
    if (pontos < atual) sugestoes.push({ data: novaData, alertas, pontos });
  }
  return sugestoes.sort((x, y) => x.pontos - y.pontos).slice(0, 3);
}
