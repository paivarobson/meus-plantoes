// Exportar e importar JSON versionado.
//
// Formato público (formato 1), o que este aplicativo exporta:
//   { app: "meus-plantoes", formato: 1, versaoApp, exportadoEm,
//     contagens: { originais, movimentacoes, auditoria },
//     ancoraAuditoria: { eventos, hashFinal },
//     dados: { originais, movimentacoes, ajustes, auditoria,
//              primeiroUsoFeito } }
//
// Também aceita o backup do aplicativo privado atual, para a primeira
// usuária trazer o histórico dela:
//   { app: "meus-plantoes", version, exportedAt, counts, checksum,
//     data: { settings, originalShifts, movements, auditEvents, meta } }
// A conversão é só de estrutura e preserva nome e auditoria; a prévia
// mostra contagens e período antes de gravar qualquer coisa, e a
// importação substitui os dados somente depois da confirmação.
//
// A leitura é estrita: arquivo de outro aplicativo, formato mais novo,
// contagens que não batem, data inexistente, turno ou papel inválido,
// duplicado, movimentação sem dia, ajuste fora da faixa e auditoria
// quebrada são recusados com mensagem em português antes da prévia,
// sem substituir dado bom por arquivo quebrado.

import { CAPITAIS, dataValida, validarFeriadoPersonalizado } from "./feriados.js";
import { AJUSTES_PADRAO, minutosDoHorario } from "./regras.js";
import { ancoraAuditoria, registrarEventoAuditoria, verificarAuditoria } from "./extras.js";

export const FORMATO_BACKUP = 1;

const clonar = (valor) => JSON.parse(JSON.stringify(valor ?? null));
const ehObjeto = (v) => !!v && typeof v === "object" && !Array.isArray(v);

export function gerarBackup(dados, versaoApp, agoraIso) {
  // Cópia independente: mexer no backup gerado não mexe nos dados vivos.
  const copia = clonar({
    originais: dados?.originais || [],
    movimentacoes: dados?.movimentacoes || [],
    ajustes: dados?.ajustes || {},
    auditoria: dados?.auditoria || [],
    primeiroUsoFeito: !!dados?.primeiroUsoFeito,
  });
  return {
    app: "meus-plantoes",
    formato: FORMATO_BACKUP,
    versaoApp,
    exportadoEm: agoraIso,
    contagens: {
      originais: copia.originais.length,
      movimentacoes: copia.movimentacoes.length,
      auditoria: copia.auditoria.length,
    },
    ancoraAuditoria: ancoraAuditoria(copia.auditoria),
    dados: copia,
  };
}

// Com segundos e milissegundos: dois backups no mesmo minuto não colidem.
export function nomeArquivoBackup(agora) {
  const p = (n, largura = 2) => String(n).padStart(largura, "0");
  return `meus-plantoes-backup-${agora.getFullYear()}${p(agora.getMonth() + 1)}${p(agora.getDate())}` +
    `-${p(agora.getHours())}${p(agora.getMinutes())}${p(agora.getSeconds())}-${p(agora.getMilliseconds(), 3)}.json`;
}

const TURNOS_PRIVADO = { diurno: "diurno", noturno: "noturno", h24: "24h", "24h": "24h" };

function converterBackupPrivado(arquivo) {
  const data = arquivo.data || {};
  for (const chave of ["originalShifts", "movements", "auditEvents"]) {
    if (data[chave] !== undefined && !Array.isArray(data[chave])) {
      throw new Error(`Backup do aplicativo atual com a lista "${chave}" inválida.`);
    }
  }
  if (data.settings !== undefined && !ehObjeto(data.settings)) {
    throw new Error("Backup do aplicativo atual com ajustes inválidos.");
  }
  const conferirContagem = (chave, lista) => {
    const declarada = arquivo.counts?.[chave];
    if (declarada !== undefined && declarada !== (lista || []).length) {
      throw new Error(
        `Contagem do arquivo não bate: "${chave}" declara ${declarada}, mas há ${(lista || []).length} itens. Arquivo recusado.`);
    }
  };
  conferirContagem("originalShifts", data.originalShifts);
  conferirContagem("movements", data.movements);
  conferirContagem("auditEvents", data.auditEvents);

  const originais = (data.originalShifts || [])
    .filter((p) => {
      if (!ehObjeto(p)) throw new Error("Plantão original inválido no arquivo.");
      return !p.isDemo;
    })
    .map((p, i) => {
      if (!dataValida(p.date)) throw new Error("Plantão original com data inválida no arquivo.");
      if (!(p.kind in TURNOS_PRIVADO)) throw new Error(`Plantão original com turno inválido no arquivo: ${String(p.kind)}.`);
      return { id: `orig-${p.id ?? i}`, data: p.date, turno: TURNOS_PRIVADO[p.kind] };
    });

  const movimentacoes = (data.movements || [])
    .filter((m) => {
      if (!ehObjeto(m)) throw new Error("Movimentação inválida no arquivo.");
      return !m.isDemo;
    })
    .map((m, i) => {
      const turnoDe = (kind) => {
        if (kind === null || kind === undefined) return "diurno";
        if (!(kind in TURNOS_PRIVADO)) throw new Error(`Movimentação com turno inválido no arquivo: ${String(kind)}.`);
        return TURNOS_PRIVADO[kind];
      };
      const turno = turnoDe(m.toKind);
      if (m.status !== undefined && !["active", "cancelled"].includes(m.status)) {
        throw new Error(`Movimentação com situação inválida no arquivo: ${String(m.status)}.`);
      }
      const base = {
        id: `mov-${m.id ?? i}`,
        origem: null,
        colega: typeof m.colleague === "string" ? m.colleague : "",
        nota: typeof m.note === "string" ? m.note : "",
        desfeita: m.status === "cancelled",
        criadaEm: m.createdAt || null,
      };
      const dia = (dataDia, papel, turnoDia) => {
        if (!dataValida(dataDia)) throw new Error("Dia de movimentação com data inválida no arquivo.");
        return { data: dataDia, papel, turno: turnoDia };
      };
      if (m.type === "extra" || m.type === "recebido") {
        if (!m.toDate) throw new Error("Movimentação extra sem dia no arquivo.");
        return {
          ...base,
          tipo: "extra",
          origem: m.type === "recebido" ? "cedido_colega" : (m.extraOrigin || "a_confirmar"),
          dias: [dia(m.toDate, "extra", turno)],
        };
      }
      if (m.type === "cessao") {
        const dataDia = m.fromDate || m.toDate;
        if (!dataDia) throw new Error("Cessão sem dia no arquivo.");
        return { ...base, tipo: "cessao", dias: [dia(dataDia, "cedido", turnoDe(m.fromKind ?? m.toKind))] };
      }
      if (m.type === "troca") {
        // Com os dois lados quando conhecidos; histórica pode ter só o
        // dia recebido (o lado cedido não é inventado). Sem nenhum
        // lado, o arquivo está quebrado.
        const dias = [];
        if (m.fromDate) dias.push(dia(m.fromDate, "cedido", turnoDe(m.fromKind)));
        if (m.toDate) dias.push(dia(m.toDate, "recebido", turno));
        if (!dias.length) throw new Error("Troca sem nenhum dia no arquivo.");
        return { ...base, tipo: "troca", dias };
      }
      throw new Error(`Movimentação com tipo inválido no arquivo: ${String(m.type)}.`);
    });

  // Auditoria preservada: cada evento antigo vira evento da cadeia nova
  // (hash cobre o evento inteiro), mantendo os campos originais.
  let auditoria = [];
  for (const bruto of data.auditEvents || []) {
    if (!ehObjeto(bruto)) throw new Error("Evento de auditoria inválido no arquivo.");
    const { hash: _h, anterior: _a, previousHash: _p, ...resto } = bruto;
    auditoria = registrarEventoAuditoria(auditoria, {
      ...resto,
      id: String(bruto.id ?? `aud-${auditoria.length}`),
      em: bruto.em || bruto.at || bruto.createdAt || bruto.timestamp || "",
      acao: bruto.acao || bruto.action || bruto.type || "evento",
      detalhe: bruto.detalhe || bruto.detail || bruto.description || "",
    });
  }

  const s = data.settings || {};
  const ajustes = { ...AJUSTES_PADRAO };
  const copiar = (de, para) => { if (s[de] !== undefined && s[de] !== null) ajustes[para] = s[de]; };
  copiar("name", "nome");
  copiar("userName", "nome");
  copiar("nome", "nome");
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
  } else if (s.calendarView !== undefined) {
    throw new Error(`Visão do calendário inválida no arquivo: ${String(s.calendarView)}.`);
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
  if (s.holidayCustom !== undefined) {
    if (!Array.isArray(s.holidayCustom)) throw new Error("Feriados personalizados inválidos no arquivo.");
    ajustes.feriadosPersonalizados = s.holidayCustom.map((f) => {
      if (!ehObjeto(f)) throw new Error("Feriado personalizado inválido no arquivo.");
      return { mesDia: f.monthDay || f.mesDia, nome: f.name || f.nome, camada: f.layer || f.camada || "municipal" };
    });
  }
  if (s.holidayHidden !== undefined) {
    if (!Array.isArray(s.holidayHidden) || s.holidayHidden.some((x) => typeof x !== "string")) {
      throw new Error("Feriados ocultos inválidos no arquivo.");
    }
    ajustes.feriadosOcultos = s.holidayHidden;
  }
  // Local de trabalho "Cidade/UF" vira a capital correspondente, se for uma.
  if (typeof s.workLocation === "string") {
    const uf = s.workLocation.split("/").pop().trim().toUpperCase();
    if (CAPITAIS.some((c) => c.uf === uf)) ajustes.capitalUf = uf;
  }
  return { originais, movimentacoes, ajustes, auditoria, primeiroUsoFeito: true };
}

const TURNOS = ["diurno", "noturno", "24h"];
const ORIGENS_EXTRA = ["vaga_aberta", "cedido_colega", "a_confirmar"];

function validarAjustes(ajustes) {
  if (ajustes === undefined) return;
  if (!ehObjeto(ajustes)) throw new Error("Ajustes inválidos no arquivo.");
  const texto = (chave) => {
    if (ajustes[chave] !== undefined && typeof ajustes[chave] !== "string") {
      throw new Error(`Ajuste "${chave}" inválido no arquivo: precisa ser texto.`);
    }
  };
  ["nome", "capitalUf", "ultimoBackupDrive", "fusoHorario"].forEach(texto);
  if (ajustes.capitalUf && !CAPITAIS.some((c) => c.uf === ajustes.capitalUf)) {
    throw new Error(`Capital inválida no arquivo: ${String(ajustes.capitalUf)}.`);
  }
  for (const [inicio, fim, rotulo] of [
    ["inicioDiurno", "fimDiurno", "diurno"],
    ["inicioNoturno", "fimNoturno", "noturno"],
  ]) {
    for (const chave of [inicio, fim]) {
      if (ajustes[chave] !== undefined && minutosDoHorario(ajustes[chave]) === null) {
        throw new Error(`Horário ${rotulo} inválido no arquivo: ${String(ajustes[chave])}.`);
      }
    }
    const i = ajustes[inicio] ?? AJUSTES_PADRAO[inicio];
    const f = ajustes[fim] ?? AJUSTES_PADRAO[fim];
    if (i === f) throw new Error(`Horário ${rotulo} com início igual ao fim no arquivo.`);
  }
  const inteiro = (chave, min, max) => {
    const v = ajustes[chave];
    if (v !== undefined && (!Number.isInteger(v) || v < min || v > max)) {
      throw new Error(`Ajuste "${chave}" fora da faixa no arquivo: ${String(v)} (esperado inteiro de ${min} a ${max}).`);
    }
  };
  inteiro("limiteMovimentacoesMes", 0, 31);
  inteiro("maxDiasSeguidos", 1, 31);
  inteiro("folgaAposMaximo", 0, 31);
  inteiro("janelaInicioDia", 1, 31);
  inteiro("janelaFimDia", 1, 31);
  for (const chave of [
    "taxaDiurnaSemanaCentavos", "taxaDiurnaFdsCentavos",
    "taxaNoturnaSemanaCentavos", "taxaNoturnaFdsCentavos",
  ]) {
    const v = ajustes[chave];
    if (v !== undefined && v !== null && (!Number.isInteger(v) || v < 0)) {
      throw new Error(`Valor da hora inválido no arquivo: ${String(v)} (esperado centavos inteiros, zero ou mais, ou em branco).`);
    }
  }
  for (const chave of [
    "evitarFolgaUnicaAposSequencia", "evitarPadraoDoisUm",
    "feriadoNacionalComoFds", "feriadoEstadualComoFds", "feriadoMunicipalComoFds",
    "projecaoLigada", "backupAutomaticoDrive",
  ]) {
    if (ajustes[chave] !== undefined && typeof ajustes[chave] !== "boolean") {
      throw new Error(`Ajuste "${chave}" inválido no arquivo: precisa ser sim ou não.`);
    }
  }
  if (ajustes.visaoCalendario !== undefined
      && !["mes", "linha_do_tempo"].includes(ajustes.visaoCalendario)) {
    throw new Error(`Visão do calendário inválida no arquivo: ${String(ajustes.visaoCalendario)}.`);
  }
  if (ajustes.feriadosCamadas !== undefined) {
    if (!ehObjeto(ajustes.feriadosCamadas)) throw new Error("Camadas de feriado inválidas no arquivo.");
    for (const [camada, valor] of Object.entries(ajustes.feriadosCamadas)) {
      if (!["nacional", "estadual", "municipal"].includes(camada) || typeof valor !== "boolean") {
        throw new Error(`Camada de feriado inválida no arquivo: ${camada}.`);
      }
    }
  }
  if (ajustes.feriadosOcultos !== undefined
      && (!Array.isArray(ajustes.feriadosOcultos)
        || ajustes.feriadosOcultos.some((x) => typeof x !== "string"))) {
    throw new Error("Feriados ocultos inválidos no arquivo.");
  }
  if (ajustes.feriadosPersonalizados !== undefined) {
    if (!Array.isArray(ajustes.feriadosPersonalizados)) {
      throw new Error("Feriados personalizados inválidos no arquivo.");
    }
    const aceitos = [];
    for (const f of ajustes.feriadosPersonalizados) {
      const r = validarFeriadoPersonalizado(f, aceitos);
      if (!r.ok) throw new Error(`Feriado personalizado inválido no arquivo: ${r.erros.join(" ")}`);
      aceitos.push(r.feriado);
    }
  }
}

function validarDados(dados) {
  if (!ehObjeto(dados) || !Array.isArray(dados.originais) || !Array.isArray(dados.movimentacoes)) {
    throw new Error("Arquivo sem as listas de plantões e movimentações.");
  }
  const idsOriginais = new Set();
  const datasOriginais = new Set();
  for (const p of dados.originais) {
    if (!ehObjeto(p)) throw new Error("Plantão original inválido no arquivo.");
    if (p.id === undefined || p.id === null || p.id === "") {
      throw new Error("Plantão original sem identificação no arquivo.");
    }
    if (idsOriginais.has(String(p.id))) throw new Error("Plantão original duplicado no arquivo.");
    idsOriginais.add(String(p.id));
    if (!dataValida(p.data)) throw new Error(`Plantão original com data inválida no arquivo: ${String(p.data)}.`);
    if (datasOriginais.has(p.data)) {
      throw new Error(`Dois plantões originais no mesmo dia no arquivo: ${p.data}.`);
    }
    datasOriginais.add(p.data);
    if (!TURNOS.includes(p.turno)) {
      throw new Error(`Plantão original com turno inválido no arquivo: ${String(p.turno)}.`);
    }
  }
  const idsMov = new Set();
  for (const m of dados.movimentacoes) {
    if (!ehObjeto(m)) throw new Error("Movimentação inválida no arquivo.");
    if (m.id === undefined || m.id === null || m.id === "") {
      throw new Error("Movimentação sem identificação no arquivo.");
    }
    if (idsMov.has(String(m.id))) throw new Error("Movimentação duplicada no arquivo.");
    idsMov.add(String(m.id));
    if (!["extra", "troca", "cessao"].includes(m.tipo)) {
      throw new Error(`Movimentação com tipo inválido no arquivo: ${String(m.tipo)}.`);
    }
    if (m.desfeita !== undefined && typeof m.desfeita !== "boolean") {
      throw new Error("Movimentação com situação inválida no arquivo.");
    }
    for (const chave of ["colega", "nota"]) {
      if (m[chave] !== undefined && m[chave] !== null && typeof m[chave] !== "string") {
        throw new Error(`Movimentação com "${chave}" inválido no arquivo.`);
      }
    }
    if (m.tipo === "extra") {
      if (!ORIGENS_EXTRA.includes(m.origem)) {
        throw new Error(`Extra com origem inválida no arquivo: ${String(m.origem)}.`);
      }
    } else if (m.origem !== undefined && m.origem !== null) {
      throw new Error("Movimentação que não é extra com origem preenchida no arquivo.");
    }
    if (!Array.isArray(m.dias) || m.dias.length === 0) {
      throw new Error("Movimentação sem dia no arquivo.");
    }
    const papeis = [];
    const datas = new Set();
    for (const d of m.dias) {
      if (!ehObjeto(d)) throw new Error("Dia de movimentação inválido no arquivo.");
      if (!dataValida(d.data)) {
        throw new Error(`Dia de movimentação com data inválida no arquivo: ${String(d.data)}.`);
      }
      if (!["cedido", "recebido", "extra"].includes(d.papel)) {
        throw new Error(`Dia de movimentação com papel inválido no arquivo: ${String(d.papel)}.`);
      }
      if (d.turno !== undefined && !TURNOS.includes(d.turno)) {
        throw new Error(`Dia de movimentação com turno inválido no arquivo: ${String(d.turno)}.`);
      }
      if (datas.has(d.data)) throw new Error(`Movimentação com o dia ${d.data} repetido no arquivo.`);
      datas.add(d.data);
      papeis.push(d.papel);
    }
    const esperado = {
      extra: ["extra"],
      cessao: ["cedido"],
    }[m.tipo];
    if (esperado && JSON.stringify(papeis) !== JSON.stringify(esperado)) {
      throw new Error(`Movimentação do tipo ${m.tipo} com dias incoerentes no arquivo.`);
    }
    if (m.tipo === "troca") {
      const ok = papeis.length <= 2
        && papeis.every((p) => p === "cedido" || p === "recebido")
        && new Set(papeis).size === papeis.length;
      if (!ok) throw new Error("Troca com dias incoerentes no arquivo.");
    }
  }
  validarAjustes(dados.ajustes);
  if (dados.auditoria !== undefined) {
    if (!Array.isArray(dados.auditoria)) throw new Error("Auditoria inválida no arquivo.");
    for (const e of dados.auditoria) {
      if (!ehObjeto(e) || typeof e.hash !== "string" || typeof e.anterior !== "string") {
        throw new Error("Evento de auditoria inválido no arquivo.");
      }
    }
    const r = verificarAuditoria(dados.auditoria);
    if (!r.integra) {
      throw new Error(`Auditoria do arquivo não confere (quebrou no evento ${r.quebrouEm + 1} de ${r.eventos}). Arquivo recusado.`);
    }
  }
  if (dados.primeiroUsoFeito !== undefined && typeof dados.primeiroUsoFeito !== "boolean") {
    throw new Error("Arquivo com marca de primeiro uso inválida.");
  }
}

// Lê o arquivo (objeto já parseado) e devolve { origem, dados, previa }.
// Não grava nada: a tela mostra a prévia e só grava após confirmação.
// Os dados devolvidos são cópia independente do objeto do arquivo.
export function lerBackup(arquivo) {
  if (!ehObjeto(arquivo)) throw new Error("Arquivo vazio ou inválido.");
  if (arquivo.app !== "meus-plantoes") {
    throw new Error("Este arquivo não é um backup do Meus Plantões (o aplicativo declarado no arquivo não confere).");
  }
  let origem;
  let dados;
  if (arquivo.formato !== undefined && arquivo.formato !== FORMATO_BACKUP) {
    if (Number.isInteger(arquivo.formato) && arquivo.formato > FORMATO_BACKUP) {
      throw new Error(
        `Este backup é de uma versão mais nova do Meus Plantões (formato ${arquivo.formato}). Atualize o aplicativo para importar.`);
    }
    throw new Error(`Formato de backup não reconhecido: ${String(arquivo.formato)}.`);
  }
  if (arquivo.formato === FORMATO_BACKUP) {
    if (!ehObjeto(arquivo.dados)) throw new Error("Backup sem os dados.");
    origem = "backup desta versão pública";
    dados = {
      originais: arquivo.dados.originais,
      movimentacoes: arquivo.dados.movimentacoes,
      ajustes: arquivo.dados.ajustes ?? {},
      auditoria: arquivo.dados.auditoria ?? [],
      primeiroUsoFeito: arquivo.dados.primeiroUsoFeito,
    };
    validarDados(dados);
    const contagens = arquivo.contagens;
    if (!ehObjeto(contagens)) throw new Error("Backup sem as contagens para conferir.");
    const reais = {
      originais: dados.originais.length,
      movimentacoes: dados.movimentacoes.length,
      auditoria: dados.auditoria.length,
    };
    for (const [chave, real] of Object.entries(reais)) {
      if (contagens[chave] !== undefined && contagens[chave] !== real) {
        throw new Error(
          `Contagem do arquivo não bate: "${chave}" declara ${contagens[chave]}, mas há ${real} itens. Arquivo recusado.`);
      }
    }
    if (contagens.originais === undefined || contagens.movimentacoes === undefined) {
      throw new Error("Backup sem as contagens para conferir.");
    }
    if (arquivo.ancoraAuditoria !== undefined) {
      const r = verificarAuditoria(dados.auditoria, arquivo.ancoraAuditoria);
      if (r.ancoraConfere === false) {
        throw new Error("A auditoria do arquivo não bate com a âncora gravada nele (pode ter sido truncada). Arquivo recusado.");
      }
    }
  } else if (ehObjeto(arquivo.data)
      && (arquivo.data.originalShifts !== undefined || arquivo.data.movements !== undefined)) {
    origem = "backup do aplicativo atual";
    dados = converterBackupPrivado(arquivo);
    validarDados(dados);
  } else {
    throw new Error("Este arquivo não é um backup do Meus Plantões reconhecido.");
  }
  dados = clonar(dados);
  if (dados.primeiroUsoFeito === undefined) dados.primeiroUsoFeito = true;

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
    auditoria: (dados.auditoria || []).length,
    nome: typeof ajustes.nome === "string" ? ajustes.nome : "",
    periodo: datas.length ? { inicio: datas[0], fim: datas[datas.length - 1] } : null,
    capitalUf: ajustes.capitalUf || "",
    temTaxas: [
      ajustes.taxaDiurnaSemanaCentavos,
      ajustes.taxaDiurnaFdsCentavos,
      ajustes.taxaNoturnaSemanaCentavos,
      ajustes.taxaNoturnaFdsCentavos,
    ].some((v) => v !== null && v !== undefined),
    // A tela usa isto para avisar antes de trocar a auditoria atual
    // por uma vazia vinda do arquivo.
    auditoriaVazia: !(dados.auditoria || []).length,
  };
  return { origem, dados, previa };
}
