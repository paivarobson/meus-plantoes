import { test } from "node:test";
import assert from "node:assert/strict";
import { CAPITAIS, feriadosBaseDoAno, feriadoNaData, feriadosDoAno, pascoa, validarFeriadoPersonalizado } from "../feriados.js";

test("27 capitais, cada uma com estadual ou municipal conhecido", () => {
  assert.equal(CAPITAIS.length, 27);
  const ufs = new Set(CAPITAIS.map((c) => c.uf));
  assert.equal(ufs.size, 27);
  for (const c of CAPITAIS) {
    assert.ok(c.capital && c.estado, c.uf);
    assert.ok(c.estadual.length + c.municipal.length >= 2, c.uf);
  }
});

test("nacionais: 9 fixos + Paixão de Cristo móvel", () => {
  const f = feriadosBaseDoAno(2026, "CE").filter((x) => x.camada === "nacional");
  assert.equal(f.length, 10);
  assert.equal(pascoa(2026), "2026-04-05");
  assert.ok(f.some((x) => x.data === "2026-04-03" && x.nome === "Paixão de Cristo"));
  assert.ok(f.some((x) => x.data === "2026-11-20"));
});

test("Fortaleza/CE por camada", () => {
  const f = feriadosBaseDoAno(2026, "CE");
  assert.deepEqual(f.filter((x) => x.camada === "estadual").map((x) => x.data), ["2026-03-25"]);
  assert.deepEqual(f.filter((x) => x.camada === "municipal").map((x) => x.data),
    ["2026-03-19", "2026-06-04", "2026-08-15"]); // inclui Corpus Christi móvel
});

test("outras capitais têm estadual e municipal próprios", () => {
  const sp = feriadosBaseDoAno(2026, "SP");
  assert.ok(sp.some((x) => x.camada === "estadual" && x.data === "2026-07-09"));
  assert.ok(sp.some((x) => x.camada === "municipal" && x.data === "2026-01-25"));
  const rs = feriadosBaseDoAno(2026, "RS");
  assert.ok(rs.some((x) => x.camada === "estadual" && x.data === "2026-09-20"));
  const ba = feriadosBaseDoAno(2026, "BA");
  assert.ok(ba.some((x) => x.camada === "estadual" && x.data === "2026-07-02"));
});

test("camada desligada, feriado oculto e personalizado", () => {
  const base = { capitalUf: "CE" };
  assert.equal(feriadoNaData("2026-03-19", base).camada, "municipal");
  assert.equal(feriadoNaData("2026-03-19",
    { ...base, feriadosCamadas: { municipal: false } }), null);
  assert.equal(feriadoNaData("2026-03-19",
    { ...base, feriadosOcultos: ["municipal:03-19"] }), null);
  const comProprio = feriadoNaData("2026-05-10", {
    ...base,
    feriadosPersonalizados: [{ mesDia: "05-10", nome: "Feriado da minha cidade", camada: "municipal" }],
  });
  assert.equal(comProprio.nome, "Feriado da minha cidade");
});

test("mesmo dia em duas camadas vale a de maior alcance", () => {
  // 05/08 em João Pessoa: estadual e municipal no mesmo dia.
  const f = feriadoNaData("2026-08-05", { capitalUf: "PB" });
  assert.equal(f.camada, "estadual");
});

test("lista do ano marca ocultos para restaurar", () => {
  const lista = feriadosDoAno(2026, { capitalUf: "CE", feriadosOcultos: ["municipal:03-19"] });
  const saoJose = lista.find((x) => x.chave === "municipal:03-19");
  assert.equal(saoJose.oculto, true);
  assert.ok(lista.every((x) => x.data.startsWith("2026-")));
});

test("personalizado: data impossível, duplicado e camada inválida", () => {
  assert.equal(validarFeriadoPersonalizado({ mesDia: "99-99", nome: "X" }).ok, false);
  assert.equal(validarFeriadoPersonalizado({ mesDia: "02-31", nome: "X" }).ok, false);
  assert.equal(validarFeriadoPersonalizado({ mesDia: "02-29", nome: "Bissexto" }).ok, true);
  assert.equal(validarFeriadoPersonalizado({ mesDia: "05-10", nome: "X", camada: "bairro" }).ok, false);
  assert.equal(validarFeriadoPersonalizado({ mesDia: "05-10", nome: "  " }).ok, false);
  const existentes = [{ mesDia: "05-10", nome: "Um", camada: "municipal" }];
  assert.equal(validarFeriadoPersonalizado(
    { mesDia: "05-10", nome: "Outro", camada: "municipal" }, existentes).ok, false);
  assert.equal(validarFeriadoPersonalizado(
    { mesDia: "05-10", nome: "Outro", camada: "estadual" }, existentes).ok, true);
});

test("personalizado inválido aparece marcado e 29/02 só em ano bissexto", () => {
  const ajustes = {
    capitalUf: "CE",
    feriadosPersonalizados: [
      { mesDia: "02-29", nome: "Dia bissexto", camada: "municipal" },
      { mesDia: "02-31", nome: "Impossível", camada: "municipal" },
      { mesDia: "05-10", nome: "Camada ruim", camada: "bairro" },
      { mesDia: "06-01", nome: "Um", camada: "municipal" },
      { mesDia: "06-01", nome: "Duplicado", camada: "municipal" },
    ],
  };
  const comum = feriadosDoAno(2027, ajustes);
  assert.equal(comum.some((f) => f.nome === "Dia bissexto"), false);
  assert.equal(comum.find((f) => f.nome === "Impossível").invalido, true);
  assert.equal(comum.find((f) => f.nome === "Camada ruim").invalido, true);
  assert.equal(comum.find((f) => f.nome === "Duplicado").invalido, true);
  const bissexto = feriadosDoAno(2028, ajustes);
  assert.ok(bissexto.some((f) => f.data === "2028-02-29" && f.nome === "Dia bissexto"));
  assert.equal(feriadoNaData("2028-02-29", ajustes).nome, "Dia bissexto");
  assert.equal(feriadoNaData("2027-05-10", ajustes), null);
});
