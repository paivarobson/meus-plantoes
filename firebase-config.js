// Configuração do Firebase e do Google Drive.
//
// PREENCHA antes de publicar (passos no README):
// 1. Crie o projeto no Firebase (plano gratuito Spark).
// 2. Registre um aplicativo Web e copie o objeto de configuração para
//    FIREBASE_CONFIG abaixo, substituindo todos os "PREENCHER".
// 3. Para o backup no Drive, crie um cliente OAuth do tipo Web no
//    Google Cloud e cole o Client ID em DRIVE_CLIENT_ID.
//
// Enquanto houver "PREENCHER", o aplicativo mostra a tela de
// configuração pendente e não tenta entrar nem gravar nada.
// A configuração Web do Firebase não é segredo: quem protege os dados
// são as regras em firestore.rules (convite + isolamento por conta).

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAeewETYCs7puy4B1gKldSougQ7RHSoMaI",
  authDomain: "meus-plantoes-1bd29.firebaseapp.com",
  projectId: "meus-plantoes-1bd29",
  storageBucket: "meus-plantoes-1bd29.firebasestorage.app",
  messagingSenderId: "278150783801",
  appId: "1:278150783801:web:9437aa994f5c456a393ee8",
};

export const DRIVE_CLIENT_ID = "278150783801-a8bf0h2oqpveid9b6tdbs0plo73aitrk.apps.googleusercontent.com";

// Feedback por e-mail, padrão já decidido no Painel do fim de
// semana: Web3Forms primeiro e FormSubmit só como contingência.
// Chave e apelido são públicos por desenho dos serviços e só
// direcionam o feedback para o e-mail do administrador; são os mesmos
// já usados no painel, com o assunto marcando Meus Plantões.
// Formulário Web3Forms próprio desta aplicação fica como melhoria
// opcional, pois criar exige confirmação por código no e-mail.
export const WEB3FORMS_ACCESS_KEY = "710c7f83-bb14-490c-84bb-7251e8fa277c";
export const FORMSUBMIT_ALIAS = "19215cb5dad7650aebfeefef9b36343f";

export function feedbackEmailConfigurado() {
  return typeof WEB3FORMS_ACCESS_KEY === "string"
    && WEB3FORMS_ACCESS_KEY.length > 0
    && !WEB3FORMS_ACCESS_KEY.includes("PREENCHER");
}

export function firebaseConfigurado() {
  return Object.values(FIREBASE_CONFIG).every(
    (v) => typeof v === "string" && v.length > 0 && !v.includes("PREENCHER"),
  );
}

export function driveConfigurado() {
  return typeof DRIVE_CLIENT_ID === "string" && !DRIVE_CLIENT_ID.includes("PREENCHER");
}
