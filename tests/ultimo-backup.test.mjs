import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const regras=readFileSync(new URL("../firestore.rules",import.meta.url),"utf8");
test("último backup por usuário na Conta e Administração",()=>{
 assert.match(app,/doc\(db, "backups", uid\)/);
 assert.match(app,/textoUltimoBackup\(estado\.modoVerComo/);
 assert.match(app,/textoUltimoBackup\(backups\[perfil\.id\]\)/);
 assert.match(app,/formatarInstanteFortaleza\(quando\)/);
 assert.match(regras,/match \/backups\/\{uid\}/);
 assert.match(regras,/allow get: if dono\(uid\) \|\| ehAdmin\(\);/);
 assert.match(regras,/allow list: if ehAdmin\(\);/);
 assert.match(regras,/allow create, update: if ehAdmin\(\)/);
});
test("Drive pessoal só dados dela e reconecta sem janela",()=>{
 const drive=readFileSync(new URL("../drive.js",import.meta.url),"utf8");
 assert.match(app,/gerarBackup\(estado\.dados/);
 assert.match(app,/conectarDrive\(true\)/);
 assert.match(drive,/drive\.file/);
 assert.doesNotMatch(app,/gerarBackup\(.*perfis/);
});
