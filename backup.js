// Exportar e importar JSON versionado.
//
// Formato público (formato 1), o que este aplicativo exporta:
//   { app: "meus-plantoes", formato: 1, versaoApp, exportadoEm,
//     contagens: { originais, movimentacoes },
//     dados: { originais, movimentacoes, ajustes, primeiroUsoFeito } }
//
// Também aceita o backup do aplicativo privado atual, para a primeira
// usuária trazer o histórico dela:
//   { app: "meus-plantoes", version, exportedAt, counts, checksum,
//     data: { settings, originalShifts, movements, auditEvents, meta } }
// A conversão é só de estrutura; a prévia mostra contagens e período
// antes de gravar qualquer coisa, e a importação substitui os dados
// somente depois da confirmação.

import { CAPITAIS } from "./feriados.js";
import { AJUSTES_PADRAO } from "./regras.js";

export const FORMATO_BACKUP = 1;

export function gerarBackup(dados, versaoApp, agoraIso) {
  const originais = dados.originais || [];
  const movimentacoes = dados.movimentacoes || [];
  return {
    app: "meus-plantoes",
    formato: FORMATO_BACKUP,
    versaoApp,
    exportadoEm: agoraIso,
    contagens: { originais: originais.length, movimentacoes: movimentacoes.length },
    dados: {
      originais,
      movimentacoes,
      ajustes: dados.ajustes || {},
      auditoria: dados.auditoria || [],
      primeiroUsoFeito: !!dados.primeiroUsoFeito,
    },
  };
}

export function nomeArquivoBackup(agora) {
  const p = (n) => String(n).padStart(2, "0");
  return `meus-plantoes-backup-${agora.getFullYear()}${p(agora.getMonth() + 1)}${p(agora.getDate())}-${p(agora.getHours())}${p(agora.getMinutes())}.json`;
}

const TURNOS_PRIVADO = { diurno: "diurno", noturno: "noturno", h24: "24h", "24h": "24h" };

function converterBackupPrivado(arquivo) {
  const data = arquivo.data || {};
  const originais = (data.originalShifts || [])
    .filter((p) => !p.isDemo && p.date)
    .map((p, i) => ({
      id: `orig-${p.id ?? i}`,
      data: p.date,
      turno: TURNOS_PRIVADO[p.kind] || "diurno",
    }));

  const movimentacoes = (data.movements || [])
    .filter((m) => !m.isDemo)
    .map((m, i) => {
      const turno = TURNOS_PRIVADO[m.toKind] || "diurno";
      const base = {
        id: `mov-${m.id ?? i}`,
        origem: null,
        colega: m.colleague || "",
        nota: m.note || "",
        desfeita: m.status === "cancelled",
        criadaEm: m.createdAt || null,
      };
      if (m.type === "extra") {
        return {
          ...base,
          tipo: "extra",
          origem: m.extraOrigin || "a_confirmar",
          dias: m.toDate ? [{ data: m.toDate, papel: "extra", turno }] : [],
        };
      }
      if (m.type === "recebido") {
        // Tipo antigo: dia cedido pelo colega para ela vira Extra.
        return {
          ...base,
          tipo: "extra",
          origem: "cedido_colega",
          dias: m.toDate ? [{ data: m.toDate, papel: "extra", turno }] : [],
        };
      }
      if (m.type === "cessao") {
        const dia = m.fromDate || m.toDate;
        return {
          ...base,
          tipo: "cessao",
          dias: dia ? [{ data: dia, papel: "cedido", turno }] : [],
        };
      }
      // troca: com os dois lados quando conhecidos; histórica pode ter
      // só o dia recebido (o lado cedido não é inventado).
      const dias = [];
      if (m.fromDate) dias.push({ data: m.fromDate, papel: "cedido", turno: TURNOS_PRIVADO[m.fromKind] || "diurno" });
      if (m.toDate) dias.push({ data: m.toDate, papel: "recebido", turno });
      return { ...base, tipo: "troca", dias };
    })
    .filter((m) => m.dias.length > 0);

  const s = data.settings || {};
  const ajustes = { ...AJUSTES_PADRAO };
  const copiar = (de, para) => { if (s[de] !== undefined && s[de] !== null) ajustes[para] = s[de]; };
  copiar("dayStart", "inicioDiurno");
  copiar("dayEnd", "fimDiurno");
  copiar("nightStart", "inicioNoturno");
  copiar("nightEnd", "fimNoturno");
  copiar("movementLimit", "limiteMovimentacoesMes");
  copiar("maxWorkStreak", "maxDiasSeguidos");
  copiar("restAfterMaxStreak", "folgaAposMaximo");
  copiar("patternAlert", "evitarPadraoDoisUm");
  copiar("productionWindowStartDay", "janelaInicioDia");
  copiar("productionWindowEndDay", "janelaFimDia");
  copiar("payDayWeekdayCents", "taxaDiurnaSemanaCentavos");
  copiar("payDayWeekendCents", "taxaDiurnaFdsCentavos");
  copiar("payNightCents", "taxaNoturnaSemanaCentavos");
  copiar("payNightWeekendCents", "taxaNoturnaFdsCentavos");
  if (s.calendarView === "linha_do_tempo" || s.calendarView === "mes") {
    ajustes.visaoCalendario = s.calendarView;
  }
  ajustes.feriadosCamadas = {
    nacional: s.holidayNationalEnabled !== false,
    estadual: s.holidayStateEnabled !== false,
    municipal: s.holidayMunicipalEnabled !== false,
  };
  // Regra de valor por camada; backup antigo tinha premissa única.
  if (s.holidayStatePayAsWeekend !== undefined) ajustes.feriadoEstadualComoFds = !!s.holidayStatePayAsWeekend;
  if (s.holidayMunicipalPayAsWeekend !== undefined) ajustes.feriadoMunicipalComoFds = !!s.holidayMunicipalPayAsWeekend;
  if (s.holidayStatePayAsWeekend === undefined && s.holidayLocalPayAsWeekend !== undefined) {
    ajustes.feriadoEstadualComoFds = !!s.holidayLocalPayAsWeekend;
    ajustes.feriadoMunicipalComoFds = !!s.holidayLocalPayAsWeekend;
  }
  if (Array.isArray(s.holidayCustom)) {
    ajustes.feriadosPersonalizados = s.holidayCustom
      .filter((f) => f && (f.monthDay || f.mesDia) && f.name)
      .map((f) => ({ mesDia: f.monthDay || f.mesDia, nome: f.name, camada: f.layer || f.camada || "municipal" }));
  }
  if (Array.isArray(s.holidayHidden)) {
    ajustes.feriadosOcultos = s.holidayHidden.filter((x) => typeof x === "string");
  }
  // Local de trabalho "Cidade/UF" vira a capital correspondente, se for uma.
  if (typeof s.workLocation === "string") {
    const uf = s.workLocation.split("/").pop().trim().toUpperCase();
    if (CAPITAIS.some((c) => c.uf === uf)) ajustes.capitalUf = uf;
  }
  return { originais, movimentacoes, ajustes, primeiroUsoFeito: true };
}

function validarDados(dados) {
  if (!dados || !Array.isArray(dados.originais) || !Array.isArray(dados.movimentacoes)) {
    throw new Error("Arquivo sem as listas de plantões e movimentações.");
  }
  const dataOk = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
  for (const p of dados.originais) {
    if (!dataOk(p.data)) throw new Error("Plantão original com data inválida no arquivo.");
  }
  for (const m of dados.movimentacoes) {
    if (!["extra", "troca", "cessao"].includes(m.tipo) || !Array.isArray(m.dias)) {
      throw new Error("Movimentação inválida no arquivo.");
    }
    for (const d of m.dias) {
      if (!dataOk(d.data) || !["cedido", "recebido", "extra"].includes(d.papel)) {
        throw new Error("Dia de movimentação inválido no arquivo.");
      }
    }
  }
}

// Lê o arquivo (objeto já parseado) e devolve { origem, dados, previa }.
// Não grava nada: a tela mostra a prévia e só grava após confirmação.
export function lerBackup(arquivo) {
  if (!arquivo || typeof arquivo !== "object") throw new Error("Arquivo vazio ou inválido.");
  let origem;
  let dados;
  if (arquivo.formato === FORMATO_BACKUP && arquivo.dados) {
    origem = "backup desta versão pública";
    dados = {
      originais: arquivo.dados.originais || [],
      movimentacoes: arquivo.dados.movimentacoes || [],
      ajustes: arquivo.dados.ajustes || {},
      auditoria: arquivo.dados.auditoria || [],
      primeiroUsoFeito: arquivo.dados.primeiroUsoFeito !== false,
    };
  } else if (arquivo.data && (arquivo.data.originalShifts || arquivo.data.movements)) {
    origem = "backup do aplicativo atual";
    dados = converterBackupPrivado(arquivo);
  } else {
    throw new Error("Este arquivo não é um backup do Meus Plantões reconhecido.");
  }
  validarDados(dados);

  const datas = [
    ...dados.originais.map((p) => p.data),
    ...dados.movimentacoes.flatMap((m) => m.dias.map((d) => d.data)),
  ].sort();
  const ativas = dados.movimentacoes.filter((m) => !m.desfeita).length;
  const ajustes = dados.ajustes || {};
  const previa = {
    origem,
    originais: dados.originais.length,
    movimentacoesAtivas: ativas,
    movimentacoesDesfeitas: dados.movimentacoes.length - ativas,
    periodo: datas.length ? { inicio: datas[0], fim: datas[datas.length - 1] } : null,
    capitalUf: ajustes.capitalUf || "",
    temTaxas: [
      ajustes.taxaDiurnaSemanaCentavos,
      ajustes.taxaDiurnaFdsCentavos,
      ajustes.taxaNoturnaSemanaCentavos,
      ajustes.taxaNoturnaFdsCentavos,
    ].some((v) => v !== null && v !== undefined),
  };
  return { origem, dados, previa };
}
