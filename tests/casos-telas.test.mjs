import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler=(a)=>readFileSync(new URL(`../${a}`,import.meta.url),"utf8");
const inv=JSON.parse(ler("tools/inventario-telas.json"));
const fonte=ler("app.js") + ler("componentes.js")+ler("index.html")+ler("extras.js");
for(const tela of inv.telas){
  test(`casos estáticos: ${tela.tela}`,()=>{
    for(const c of tela.controles){
      const geradoPorComponente = c.id.endsWith("-nome") || c.id.endsWith("-sobrenome");
      assert.ok(fonte.includes(`id="${c.id}"`)||fonte.includes(`id: "${c.id}"`)||fonte.includes(`id='${c.id}'`)||(geradoPorComponente&&fonte.includes("camposNomeSobrenome"))||fonte.includes(`campoData("${c.id}")`)||fonte.includes(`campoDiaMes("${c.id}")`)||fonte.includes(`campoDiaMes("${c.id}")`),`${c.id} ausente da fonte`);
      const refs=fonte.split(c.id).length-1;
      assert.ok(refs>=2||geradoPorComponente,`${c.id} sem ligação (handler/leitura) na fonte`);
      assert.ok(c.caso.length>10&&c.evidencia,`${c.id} sem caso ou evidência`);
    }
  });
}
test("sem NaN nem [object] em texto de tela",()=>{
  assert.ok(!/>\s*NaN\s*</.test(fonte)); assert.ok(!fonte.includes("[object "));
});
test("evidência por tela no inventário",()=>{
  for(const t of inv.telas) assert.match(t.evidencia,/^evidencias\/<versao>\//);
});
