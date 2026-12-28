import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const css=readFileSync(new URL("../styles.css",import.meta.url),"utf8");
test("Fechar flutuante centralizado sem largura inteira",()=>{const m=css.match(/\.folha-fechar-flutuante\{([^}]+)\}/);assert.ok(m);assert.match(m[1],/width:fit-content/);assert.match(m[1],/margin:16px auto 0/);assert.doesNotMatch(m[1],/(^|;)width:100%/)});
