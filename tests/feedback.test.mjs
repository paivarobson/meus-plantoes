import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("feedback simples: botão fácil, só texto, nome e e-mail da conta", () => {
  const app = ler("app.js"), index = ler("index.html"), regras = ler("firestore.rules");
  assert.match(index, /id="btn-feedback"[^>]*>Feedback</);
  assert.match(app, /id="feedback-texto"/);
  assert.match(app, /id="feedback-enviar"[^>]*>Enviar</);
  assert.match(app, /api\.web3forms\.com\/submit/);
  assert.match(app, /formsubmit\.co\/ajax/);
  assert.match(app, /contingência/);
  assert.ok(app.indexOf("api.web3forms.com") < app.indexOf("formsubmit.co"), "Web3Forms primeiro");
  assert.doesNotMatch(app, /paivawork@hotmail\.com/);
  assert.match(app, /access_key: WEB3FORMS_ACCESS_KEY/);
  const config = ler("firebase-config.js");
  assert.doesNotMatch(config, /WEB3FORMS_ACCESS_KEY = "PREENCHER"/);
  assert.match(config, /FORMSUBMIT_ALIAS/);
  assert.match(config, /Web3Forms/);
  assert.match(app, /collection\(db, "feedback"\)/);
  assert.match(regras, /match \/feedback\/\{id\}/);
  assert.match(regras, /allow get, list, delete: if ehAdmin\(\);/);
});

import { FEEDBACK_IMAGEM, dimensoesFeedbackImagem, imagemFeedbackValida } from "../extras.js";

test("feedback com imagem: limites, compressão, prévia e só administrador vê", () => {
  assert.equal(FEEDBACK_IMAGEM.originalMaxBytes, 10 * 1024 * 1024);
  assert.equal(FEEDBACK_IMAGEM.comprimidaMaxBytes, 350 * 1024);
  assert.deepEqual(dimensoesFeedbackImagem(4000, 3000), { largura: 1280, altura: 960 });
  assert.deepEqual(dimensoesFeedbackImagem(800, 600), { largura: 800, altura: 600 });
  assert.equal(imagemFeedbackValida("data:image/jpeg;base64,/9j/"), true);
  assert.equal(imagemFeedbackValida("data:image/png;base64,AAAA"), false);
  assert.equal(imagemFeedbackValida("data:image/jpeg;base64," + "A".repeat(500001)), false);
  const app = ler("app.js"), regras = ler("firestore.rules"), css = ler("styles.css");
  assert.match(app, /id="feedback-imagem" accept="image\/jpeg,image\/png,image\/webp"/);
  assert.match(app, /id="feedback-previa"/);
  assert.match(app, /id="feedback-imagem-remover"/);
  assert.match(app, /createImageBitmap\(arquivo\)/);
  assert.match(app, /canvas\.toDataURL\("image\/jpeg"/);
  assert.match(app, /só o administrador vê/);
  assert.match(app, /Imagem anexada: veja na Administração/);
  assert.match(app, /feedback-imagem-admin/);
  assert.match(css, /#feedback-previa img/);
  // Regra: imagem opcional validada, leitura continua só do administrador.
  assert.match(regras, /'imagem', 'imagemNome', 'imagemTamanho', 'imagemLargura', 'imagemAltura'/);
  assert.match(regras, /imagem\.size\(\) <= 500000/);
  assert.match(regras, /imagemTamanho <= 358400/);
  assert.match(regras, /allow get, list, delete: if ehAdmin\(\);/);
});
