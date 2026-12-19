// Feriados brasileiros por camada: nacional + estadual e municipal das
// capitais. Base inicial com os feriados conhecidos; a lista é editável
// nos Ajustes (ocultar um feriado da base ou adicionar um próprio), porque
// feriado local muda por lei e a pessoa confere o do local dela.
//
// Formato de cada item: [mesDia "MM-DD", nome] ou ["corpus-christi", nome]
// para o feriado móvel (60 dias depois da Páscoa).
// Camadas: "nacional" | "estadual" | "municipal".

export const CAPITAIS = [
  { uf: "AC", estado: "Acre", capital: "Rio Branco",
    estadual: [["01-23", "Dia do Evangélico"], ["06-15", "Aniversário do Acre"], ["09-05", "Dia da Amazônia"]],
    municipal: [["01-20", "São Sebastião"], ["12-28", "Aniversário de Rio Branco"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "AL", estado: "Alagoas", capital: "Maceió",
    estadual: [["06-24", "São João"], ["06-29", "São Pedro"], ["09-16", "Emancipação Política de Alagoas"]],
    municipal: [["08-27", "Nossa Senhora dos Prazeres"], ["12-05", "Aniversário de Maceió"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "AP", estado: "Amapá", capital: "Macapá",
    estadual: [["03-19", "São José"], ["09-13", "Criação do Território Federal do Amapá"]],
    municipal: [["02-04", "Aniversário de Macapá"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "AM", estado: "Amazonas", capital: "Manaus",
    estadual: [["09-05", "Elevação do Amazonas a Província"]],
    municipal: [["10-24", "Aniversário de Manaus"], ["12-08", "Nossa Senhora da Conceição"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "BA", estado: "Bahia", capital: "Salvador",
    estadual: [["07-02", "Independência da Bahia"]],
    municipal: [["06-24", "São João"], ["12-08", "Nossa Senhora da Conceição da Praia"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "CE", estado: "Ceará", capital: "Fortaleza",
    estadual: [["03-25", "Data Magna do Ceará"]],
    municipal: [["03-19", "Dia de São José"], ["08-15", "Nossa Senhora da Assunção"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "DF", estado: "Distrito Federal", capital: "Brasília",
    estadual: [["11-30", "Dia do Evangélico"]],
    municipal: [["corpus-christi", "Corpus Christi"]] },
  { uf: "ES", estado: "Espírito Santo", capital: "Vitória",
    estadual: [["05-23", "Colonização do Solo Espírito-santense"]],
    municipal: [["09-08", "Nossa Senhora da Vitória"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "GO", estado: "Goiás", capital: "Goiânia",
    estadual: [["corpus-christi", "Corpus Christi"]],
    municipal: [["05-24", "Nossa Senhora Auxiliadora"], ["10-24", "Aniversário de Goiânia"]] },
  { uf: "MA", estado: "Maranhão", capital: "São Luís",
    estadual: [["07-28", "Adesão do Maranhão à Independência"]],
    municipal: [["06-29", "São Pedro"], ["09-08", "Aniversário de São Luís"], ["12-08", "Nossa Senhora da Conceição"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "MT", estado: "Mato Grosso", capital: "Cuiabá",
    estadual: [["corpus-christi", "Corpus Christi"]],
    municipal: [["04-08", "Aniversário de Cuiabá"], ["12-08", "Nossa Senhora da Conceição"]] },
  { uf: "MS", estado: "Mato Grosso do Sul", capital: "Campo Grande",
    estadual: [["10-11", "Criação do Estado de Mato Grosso do Sul"]],
    municipal: [["06-13", "Santo Antônio"], ["08-26", "Aniversário de Campo Grande"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "MG", estado: "Minas Gerais", capital: "Belo Horizonte",
    estadual: [],
    municipal: [["08-15", "Nossa Senhora da Boa Viagem"], ["12-08", "Nossa Senhora da Conceição"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "PA", estado: "Pará", capital: "Belém",
    estadual: [["08-15", "Adesão do Pará à Independência"]],
    municipal: [["01-12", "Aniversário de Belém"], ["12-08", "Nossa Senhora da Conceição"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "PB", estado: "Paraíba", capital: "João Pessoa",
    estadual: [["08-05", "Fundação da Paraíba"]],
    municipal: [["06-24", "São João"], ["08-05", "Nossa Senhora das Neves"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "PR", estado: "Paraná", capital: "Curitiba",
    estadual: [["12-19", "Emancipação Política do Paraná"]],
    municipal: [["09-08", "Nossa Senhora da Luz dos Pinhais"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "PE", estado: "Pernambuco", capital: "Recife",
    estadual: [["03-06", "Data Magna de Pernambuco"], ["06-24", "São João"]],
    municipal: [["07-16", "Nossa Senhora do Carmo"], ["12-08", "Nossa Senhora da Conceição"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "PI", estado: "Piauí", capital: "Teresina",
    estadual: [["03-13", "Batalha do Jenipapo"], ["10-19", "Dia do Piauí"]],
    municipal: [["08-16", "Aniversário de Teresina"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "RJ", estado: "Rio de Janeiro", capital: "Rio de Janeiro",
    estadual: [["04-23", "São Jorge"], ["corpus-christi", "Corpus Christi"]],
    municipal: [["01-20", "São Sebastião"]] },
  { uf: "RN", estado: "Rio Grande do Norte", capital: "Natal",
    estadual: [["10-03", "Mártires de Cunhaú e Uruaçu"]],
    municipal: [["01-06", "Santos Reis"], ["11-21", "Nossa Senhora da Apresentação"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "RS", estado: "Rio Grande do Sul", capital: "Porto Alegre",
    estadual: [["09-20", "Revolução Farroupilha"]],
    municipal: [["02-02", "Nossa Senhora dos Navegantes"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "RO", estado: "Rondônia", capital: "Porto Velho",
    estadual: [["01-04", "Criação do Estado de Rondônia"]],
    municipal: [["10-02", "Aniversário de Porto Velho"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "RR", estado: "Roraima", capital: "Boa Vista",
    estadual: [["10-05", "Criação do Estado de Roraima"]],
    municipal: [["01-20", "São Sebastião"], ["07-09", "Aniversário de Boa Vista"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "SC", estado: "Santa Catarina", capital: "Florianópolis",
    estadual: [["08-11", "Data Magna de Santa Catarina"]],
    municipal: [["03-23", "Aniversário de Florianópolis"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "SP", estado: "São Paulo", capital: "São Paulo",
    estadual: [["07-09", "Revolução Constitucionalista"]],
    municipal: [["01-25", "Aniversário de São Paulo"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "SE", estado: "Sergipe", capital: "Aracaju",
    estadual: [["06-24", "São João"], ["07-08", "Emancipação Política de Sergipe"]],
    municipal: [["03-17", "Aniversário de Aracaju"], ["12-08", "Nossa Senhora da Conceição"], ["corpus-christi", "Corpus Christi"]] },
  { uf: "TO", estado: "Tocantins", capital: "Palmas",
    estadual: [["03-18", "Autonomia do Tocantins"], ["09-08", "Nossa Senhora da Natividade"], ["10-05", "Criação do Estado do Tocantins"]],
    municipal: [["03-19", "São José"], ["05-20", "Aniversário de Palmas"], ["corpus-christi", "Corpus Christi"]] },
];

export const FERIADOS_NACIONAIS = [
  ["01-01", "Confraternização Universal"],
  ["04-21", "Tiradentes"],
  ["05-01", "Dia do Trabalho"],
  ["09-07", "Independência do Brasil"],
  ["10-12", "Nossa Senhora Aparecida"],
  ["11-02", "Finados"],
  ["11-15", "Proclamação da República"],
  ["11-20", "Dia Nacional de Zumbi e da Consciência Negra"],
  ["12-25", "Natal"],
  // Móvel: Paixão de Cristo, 2 dias antes da Páscoa (lei federal).
];

export function capitalPorUf(uf) {
  return CAPITAIS.find((c) => c.uf === uf) || null;
}

export function somarDias(data, n) {
  const d = new Date(data + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Domingo de Páscoa (algoritmo gregoriano anônimo).
export function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
}

function resolver(item, ano) {
  const [quando, nome] = item;
  if (quando === "corpus-christi") return { data: somarDias(pascoa(ano), 60), nome, chave: "corpus-christi" };
  return { data: `${ano}-${quando}`, nome, chave: quando };
}

// Feriados da base para um ano e uma capital, sem aplicar ajustes.
// Cada item: { data, nome, camada, chave } — chave identifica o feriado
// da base para poder ocultar ("nacional:01-01", "municipal:corpus-christi").
export function feriadosBaseDoAno(ano, uf) {
  const cap = capitalPorUf(uf);
  const lista = [];
  for (const item of FERIADOS_NACIONAIS) {
    const f = resolver(item, ano);
    lista.push({ ...f, camada: "nacional", chave: `nacional:${f.chave}` });
  }
  lista.push({
    data: somarDias(pascoa(ano), -2),
    nome: "Paixão de Cristo",
    camada: "nacional",
    chave: "nacional:paixao-de-cristo",
  });
  if (cap) {
    for (const item of cap.estadual) {
      const f = resolver(item, ano);
      lista.push({ ...f, camada: "estadual", chave: `estadual:${f.chave}` });
    }
    for (const item of cap.municipal) {
      const f = resolver(item, ano);
      lista.push({ ...f, camada: "municipal", chave: `municipal:${f.chave}` });
    }
  }
  return lista.sort((x, y) => x.data.localeCompare(y.data) || x.camada.localeCompare(y.camada));
}

// Feriado vigente numa data, respeitando os ajustes da pessoa:
// ajustes.capitalUf, ajustes.feriadosCamadas {nacional, estadual, municipal},
// ajustes.feriadosOcultos [chave...],
// ajustes.feriadosPersonalizados [{mesDia, nome, camada}].
// Se duas camadas caem no mesmo dia, vale a de maior alcance
// (nacional > estadual > municipal) para a regra de valor.
const PESO_CAMADA = { nacional: 3, estadual: 2, municipal: 1 };
export const CAMADAS_FERIADO = Object.keys(PESO_CAMADA);

export function ehBissexto(ano) {
  return ano % 4 === 0 && (ano % 100 !== 0 || ano % 400 === 0);
}

// "MM-DD" real no calendário. 29/02 é aceito como feriado recorrente,
// mas só aparece (e só vale) em ano bissexto.
export function mesDiaValido(mesDia) {
  if (typeof mesDia !== "string" || !/^\d{2}-\d{2}$/.test(mesDia)) return false;
  const [mes, dia] = mesDia.split("-").map(Number);
  const diasNoMes = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= diasNoMes[mes - 1];
}

export function dataValida(data) {
  if (typeof data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
  const [ano, mes, dia] = data.split("-").map(Number);
  if (!mesDiaValido(data.slice(5))) return false;
  if (mes === 2 && dia === 29) return ehBissexto(ano);
  return true;
}

// Valida um feriado personalizado antes de gravar. Devolve
// { ok, erros, feriado } com o feriado normalizado (nome aparado,
// camada padrão municipal só quando ausente). Duplicado é o mesmo
// dia na mesma camada, mesmo com nome diferente.
export function validarFeriadoPersonalizado(feriado, existentes = []) {
  const erros = [];
  if (!feriado || typeof feriado !== "object" || Array.isArray(feriado)) {
    return { ok: false, erros: ["Feriado personalizado inválido."], feriado: null };
  }
  const mesDia = feriado.mesDia;
  const nome = typeof feriado.nome === "string" ? feriado.nome.trim() : "";
  const camada = feriado.camada === undefined || feriado.camada === null || feriado.camada === ""
    ? "municipal" : feriado.camada;
  if (!mesDiaValido(mesDia)) erros.push("Data do feriado inválida: use um dia e mês que existem (ex.: 19/03).");
  if (!nome) erros.push("Dê um nome ao feriado personalizado.");
  if (!CAMADAS_FERIADO.includes(camada)) erros.push("Camada do feriado inválida: use nacional, estadual ou municipal.");
  if (!erros.length && (existentes || []).some((f) => f && f.mesDia === mesDia
      && (f.camada || "municipal") === camada)) {
    erros.push("Já existe um feriado personalizado nesse dia e nessa camada.");
  }
  return {
    ok: erros.length === 0,
    erros,
    feriado: erros.length ? null : { mesDia, nome, camada },
  };
}

// Personalizados utilizáveis: inválidos e duplicados ficam fora do
// cálculo (a lista do ano os mostra marcados, ver feriadosDoAno).
function personalizadosValidos(ajustes) {
  const vistos = new Set();
  const lista = [];
  for (const f of (ajustes && ajustes.feriadosPersonalizados) || []) {
    const r = validarFeriadoPersonalizado(f);
    if (!r.ok) continue;
    const chave = `${r.feriado.mesDia}|${r.feriado.camada}`;
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    lista.push(r.feriado);
  }
  return lista;
}

export function feriadoNaData(data, ajustes = {}) {
  if (!dataValida(data)) return null;
  ajustes = ajustes || {};
  const camadas = { nacional: true, estadual: true, municipal: true, ...(ajustes.feriadosCamadas || {}) };
  const ocultos = new Set(ajustes.feriadosOcultos || []);
  const candidatos = [];
  for (const f of feriadosBaseDoAno(Number(data.slice(0, 4)), ajustes.capitalUf)) {
    if (f.data === data && camadas[f.camada] && !ocultos.has(f.chave)) candidatos.push(f);
  }
  for (const f of personalizadosValidos(ajustes)) {
    if (f.mesDia === data.slice(5) && camadas[f.camada]) {
      candidatos.push({ data, nome: f.nome, camada: f.camada, personalizado: true });
    }
  }
  if (!candidatos.length) return null;
  candidatos.sort((a, b) => PESO_CAMADA[b.camada] - PESO_CAMADA[a.camada]);
  return candidatos[0];
}

// Todos os feriados vigentes de um ano (para a lista editável dos Ajustes),
// incluindo os ocultos marcados, para poder restaurar.
export function feriadosDoAno(ano, ajustes = {}) {
  ajustes = ajustes || {};
  const camadas = { nacional: true, estadual: true, municipal: true, ...(ajustes.feriadosCamadas || {}) };
  const ocultos = new Set(ajustes.feriadosOcultos || []);
  const lista = feriadosBaseDoAno(ano, ajustes.capitalUf).map((f) => ({
    ...f,
    oculto: ocultos.has(f.chave),
    camadaLigada: !!camadas[f.camada],
  }));
  const vistos = new Set();
  for (const bruto of ajustes.feriadosPersonalizados || []) {
    const r = validarFeriadoPersonalizado(bruto);
    if (!r.ok) {
      // Não some em silêncio: aparece marcado para a pessoa corrigir.
      lista.push({
        data: bruto && typeof bruto.mesDia === "string" && /^\d{2}-\d{2}$/.test(bruto.mesDia)
          ? `${ano}-${bruto.mesDia}` : null,
        nome: bruto && typeof bruto.nome === "string" ? bruto.nome : "",
        camada: bruto ? bruto.camada : undefined,
        personalizado: true,
        oculto: false,
        camadaLigada: false,
        invalido: true,
        erros: r.erros,
      });
      continue;
    }
    const f = r.feriado;
    const chave = `${f.mesDia}|${f.camada}`;
    if (vistos.has(chave)) {
      lista.push({
        data: `${ano}-${f.mesDia}`, nome: f.nome, camada: f.camada,
        personalizado: true, oculto: false, camadaLigada: false,
        invalido: true,
        erros: ["Feriado personalizado duplicado nesse dia e nessa camada."],
      });
      continue;
    }
    vistos.add(chave);
    if (f.mesDia === "02-29" && !ehBissexto(ano)) continue;
    lista.push({
      data: `${ano}-${f.mesDia}`,
      nome: f.nome,
      camada: f.camada,
      personalizado: true,
      oculto: false,
      camadaLigada: !!camadas[f.camada],
    });
  }
  return lista.sort((x, y) => String(x.data || "9999").localeCompare(String(y.data || "9999")));
}
