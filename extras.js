// Funções puras de paridade com o miniapp: exportação .ics, conferência
// do demonstrativo e auditoria encadeada. Sem DOM e sem rede, para os
// testes cobrirem a mesma lógica da tela.

import {
  agendaEfetiva, ajustesComPadrao, intervaloDoTurno, previsaoDaJanela,
  simular, somarDias,
} from "./regras.js";

// ---------- exportação .ics ----------

function escaparIcs(texto) {
  return String(texto ?? "")
    .replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function carimboIcs(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new Error("Data de geração do arquivo .ics inválida.");
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

// Minutos absolutos (régua de calendário) viram "AAAAMMDDTHHMMSS".
function dataHoraIcs(minutosAbsolutos) {
  const d = new Date(minutosAbsolutos * 60000);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}` +
    `T${p(d.getUTCHours())}${p(d.getUTCMinutes())}00`;
}

// Deslocamento (em minutos) de um fuso IANA num instante UTC.
function deslocamentoFusoMinutos(fuso, instanteUtcMs) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: fuso, hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(instanteUtcMs));
  const v = Object.fromEntries(partes.map((x) => [x.type, Number(x.value)]));
  const comoUtc = Date.UTC(v.year, v.month - 1, v.day, v.hour % 24, v.minute, v.second);
  return Math.round((comoUtc - instanteUtcMs) / 60000);
}

// Hora de parede num fuso IANA vira instante UTC (minutos absolutos).
function paredeParaUtcMinutos(minutosParede, fuso) {
  let utc = minutosParede;
  for (let i = 0; i < 3; i++) {
    utc = minutosParede - deslocamentoFusoMinutos(fuso, utc * 60000);
  }
  return utc;
}

const ROTULO_ICS = {
  original: "Plantão",
  extra: "Plantão extra",
  troca: "Plantão (troca)",
};

// Gera o .ics dos plantões efetivos (cedido não entra), seguindo a
// mesma regra de virada das horas: o fim é o início mais a duração do
// período configurado, então diurno 19h-07h termina no dia seguinte,
// noturno 01h-13h termina no mesmo dia e 24h termina 24h depois.
// Nunca gera evento terminando antes de começar; horário inválido
// lança erro em português em vez de arquivo quebrado.
// Fuso: passe opcoes.fusoHorario (ou ajustes.fusoHorario) com um nome
// IANA, ex.: "America/Fortaleza", e os horários saem em UTC (com Z),
// sem deslocar ao importar em outro fuso. Sem fuso informado, sai
// horário local flutuante, como o calendário do celular lê.
export function gerarIcs(originais, movimentacoes, ajustes, agoraIso, opcoes = {}) {
  const a = ajustesComPadrao(ajustes);
  const fuso = opcoes.fusoHorario || a.fusoHorario || null;
  if (fuso) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: fuso });
    } catch {
      throw new Error(`Fuso horário inválido para o arquivo .ics: ${String(fuso)}.`);
    }
  }
  const agenda = agendaEfetiva(originais, movimentacoes);
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Meus Plantoes//PT-BR",
    "CALSCALE:GREGORIAN",
    ...(fuso ? [`X-WR-TIMEZONE:${fuso}`] : []),
  ];
  const datas = [...agenda.keys()].sort();
  for (const data of datas) {
    const p = agenda.get(data);
    if (p.tipo === "cedido") continue;
    const intervalo = intervaloDoTurno(data, p.turno, a);
    if (!intervalo) {
      throw new Error(
        `Não dá para gerar o .ics: horário ou turno inválido em ${data}. Confira os horários nos Ajustes.`);
    }
    const inicio = fuso ? paredeParaUtcMinutos(intervalo.inicioMin, fuso) : intervalo.inicioMin;
    const fim = fuso ? paredeParaUtcMinutos(intervalo.fimMin, fuso) : intervalo.fimMin;
    const sufixo = fuso ? "Z" : "";
    linhas.push(
      "BEGIN:VEVENT",
      `UID:${data}-${p.tipo}-${p.turno}@meus-plantoes`,
      `DTSTAMP:${carimboIcs(agoraIso)}`,
      `DTSTART:${dataHoraIcs(inicio)}${sufixo}`,
      `DTEND:${dataHoraIcs(fim)}${sufixo}`,
      `SUMMARY:${escaparIcs(ROTULO_ICS[p.tipo] || "Plantão")}`,
      "END:VEVENT",
    );
  }
  linhas.push("END:VCALENDAR");
  return linhas.join("\r\n") + "\r\n";
}

// ---------- conferência do demonstrativo ----------

// Tolerância declarada: diferença de até 0,01h (36 segundos) por
// categoria ainda confere, porque o demonstrativo arredonda as horas.
export const TOLERANCIA_HORAS_DEMONSTRATIVO = 0.01;

const ROTULO_CATEGORIA = {
  diurnaSemana: "Diurna, semana",
  diurnaFds: "Diurna, fim de semana",
  noturnaSemana: "Noturna, semana",
  noturnaFds: "Noturna, fim de semana",
};

// Aceita número ou texto numérico com vírgula ou ponto. Vazio conta
// como zero (campo não preenchido). Negativo, infinito, NaN ou texto
// inválido é erro nomeado, nunca zero silencioso.
function lerHorasDigitadas(valor) {
  if (valor === null || valor === undefined || valor === "") return { ok: true, horas: 0 };
  const numero = typeof valor === "string"
    ? Number(valor.trim().replace(",", "."))
    : valor;
  if (typeof numero !== "number" || !Number.isFinite(numero) || numero < 0) {
    return { ok: false, horas: null };
  }
  return { ok: true, horas: numero };
}

// Compara as horas digitadas do demonstrativo com a previsão da janela.
// digitadas: { diurnaSemana, diurnaFds, noturnaSemana, noturnaFds } em horas.
// Resultado traz valido, erros em português, toleranciaHoras e, por
// categoria, esperado, digitado, diferencaHoras e o valor da diferença.
export function conferirDemonstrativo(originais, movimentacoes, ajustes, dataRef, digitadas) {
  const prev = previsaoDaJanela(originais, movimentacoes, ajustes, dataRef);
  const chaves = Object.keys(ROTULO_CATEGORIA);
  const categorias = {};
  const erros = [...prev.erros];
  let confere = !prev.temHorarioInvalido;
  let diferencaValorCentavos = 0;
  let temTaxaFaltando = false;
  for (const chave of chaves) {
    const esperado = prev.categorias[chave].horas;
    const leitura = lerHorasDigitadas(digitadas?.[chave]);
    if (!leitura.ok) {
      erros.push(`Horas do demonstrativo em "${ROTULO_CATEGORIA[chave]}" inválidas: use número zero ou maior.`);
      categorias[chave] = {
        esperado, digitado: null, diferencaHoras: null,
        diferencaValorCentavos: null, dentroDaTolerancia: false,
      };
      confere = false;
      continue;
    }
    const digitado = leitura.horas;
    const diferencaHoras = Math.round((digitado - esperado) * 1000) / 1000;
    const dentroDaTolerancia = Math.abs(diferencaHoras) <= TOLERANCIA_HORAS_DEMONSTRATIVO;
    if (!dentroDaTolerancia) confere = false;
    const taxa = prev.categorias[chave].taxaCentavos;
    let diferencaValor = null;
    if (taxa === null || taxa === undefined) {
      if (!dentroDaTolerancia) temTaxaFaltando = true;
    } else {
      diferencaValor = Math.round(diferencaHoras * taxa);
      diferencaValorCentavos += diferencaValor;
    }
    categorias[chave] = {
      esperado, digitado, diferencaHoras,
      diferencaValorCentavos: diferencaValor, dentroDaTolerancia,
    };
  }
  const valido = erros.length === 0;
  return {
    janela: prev.janela,
    plantoes: prev.plantoes,
    categorias,
    confere: valido && confere,
    valido,
    erros,
    toleranciaHoras: TOLERANCIA_HORAS_DEMONSTRATIVO,
    diferencaValorCentavos: temTaxaFaltando || !valido ? null : diferencaValorCentavos,
  };
}

// ---------- auditoria encadeada ----------

// Hash síncrono (cyrb53 em duas sementes). Não é assinatura: quem tem
// a função consegue recalcular a cadeia, por isso a âncora (contagem +
// hash final guardados fora da lista) é o que detecta truncamento.
// Eventos novos levam versaoHash 2 e o hash cobre o evento inteiro
// (todos os campos, em ordem estável), não só id/em/acao/detalhe.
// Eventos antigos, sem versaoHash, conferem pela fórmula antiga para
// a cadeia já guardada não quebrar na atualização.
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

function textoEstavel(valor) {
  if (valor === null || typeof valor !== "object") return JSON.stringify(valor) ?? "null";
  if (Array.isArray(valor)) return `[${valor.map(textoEstavel).join(",")}]`;
  const chaves = Object.keys(valor).sort();
  return `{${chaves.map((k) => `${JSON.stringify(k)}:${textoEstavel(valor[k])}`).join(",")}}`;
}

export function hashEvento(evento, anterior) {
  if (evento.versaoHash === 2) {
    const { hash, anterior: _anterior, ...resto } = evento;
    return hashTexto(textoEstavel({ anterior, ...resto }));
  }
  return hashTexto([anterior, evento.id, evento.em, evento.acao, evento.detalhe].join("|"));
}

// Âncora da cadeia: guardar isto fora da lista (ex.: nos ajustes ou no
// backup) e passar de volta a verificarAuditoria detecta apagar o
// último evento, que a cadeia sozinha não percebe.
export function ancoraAuditoria(auditoria) {
  const lista = Array.isArray(auditoria) ? auditoria : [];
  return {
    eventos: lista.length,
    hashFinal: lista.length ? lista[lista.length - 1].hash ?? null : null,
  };
}

// Devolve a lista nova com o evento encadeado ao último. Append-only:
// nada aqui edita nem apaga evento anterior.
export function registrarEventoAuditoria(auditoria, evento) {
  const lista = Array.isArray(auditoria) ? auditoria : [];
  const anterior = lista.length ? lista[lista.length - 1].hash : "inicio";
  const { hash: _hash, anterior: _ant, ...limpo } = evento || {};
  const completo = { ...limpo, versaoHash: 2, anterior };
  completo.hash = hashEvento(completo, anterior);
  return [...lista, completo];
}

// Verifica a cadeia. Com ancoraEsperada ({ eventos, hashFinal }
// guardada fora da lista), também detecta truncamento e troca do fim
// da cadeia. Sem âncora, provaCompleta vem false: a cadeia confere por
// dentro, mas apagar o último evento passaria despercebido.
export function verificarAuditoria(auditoria, ancoraEsperada = null) {
  if (!Array.isArray(auditoria)) {
    return {
      integra: false, eventos: 0, quebrouEm: 0, hashFinal: null,
      ancoraConfere: null, provaCompleta: false,
      erro: "Auditoria não é uma lista de eventos.",
    };
  }
  const lista = auditoria;
  let anterior = "inicio";
  for (let i = 0; i < lista.length; i++) {
    const e = lista[i];
    if (!e || typeof e !== "object" || e.anterior !== anterior
        || typeof e.hash !== "string" || e.hash !== hashEvento(e, anterior)) {
      return {
        integra: false, eventos: lista.length, quebrouEm: i,
        hashFinal: ancoraAuditoria(lista).hashFinal,
        ancoraConfere: null, provaCompleta: false,
      };
    }
    anterior = e.hash;
  }
  const ancora = ancoraAuditoria(lista);
  let ancoraConfere = null;
  if (ancoraEsperada) {
    ancoraConfere = ancoraEsperada.eventos === ancora.eventos
      && (ancoraEsperada.hashFinal ?? null) === ancora.hashFinal;
  }
  return {
    integra: ancoraConfere !== false,
    eventos: lista.length,
    quebrouEm: null,
    hashFinal: ancora.hashFinal,
    ancoraConfere,
    provaCompleta: ancoraConfere === true,
  };
}

// ---------- sugestão de dias vizinhos ----------

function pontuar(alertas) {
  return alertas.reduce((s, al) => s + (al.nivel === "vermelho" ? 3 : 1), 0);
}

// Para extra e para o dia recebido da troca, testa os dias vizinhos
// (até 3 para cada lado) e devolve os que geram menos alertas que o
// dia escolhido. Dia já trabalhado não é sugerido, incluindo a
// segunda metade de um plantão 24h do dia anterior.
export function sugerirDiasVizinhos(originais, movimentacoes, candidata, ajustes) {
  const papelAlvo = candidata.tipo === "extra" ? "extra" : "recebido";
  const diaAlvo = candidata.dias.find((d) => d.papel === papelAlvo);
  if (!diaAlvo) return [];
  const atual = pontuar(simular(originais, movimentacoes, candidata, ajustes).alertas);
  if (atual === 0) return [];
  const agenda = agendaEfetiva(originais, movimentacoes);
  const trabalho = new Set();
  for (const [data, p] of agenda) {
    if (p.tipo === "cedido") continue;
    trabalho.add(data);
    if (p.turno === "24h") trabalho.add(somarDias(data, 1));
  }
  const sugestoes = [];
  for (const delta of [-3, -2, -1, 1, 2, 3]) {
    const novaData = somarDias(diaAlvo.data, delta);
    if (trabalho.has(novaData)) continue;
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
