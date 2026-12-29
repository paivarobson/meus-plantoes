# Meus Plantões — versão pública

PWA estático (HTML, CSS e JavaScript, sem etapa de build) para acompanhar
plantões, extras, trocas e dias cedidos sem perder a escala original.
Feito para publicar no GitHub Pages, com contas e sincronização no
Firebase (plano gratuito Spark). Alcance inicial: Brasil, feriados das
capitais com lista editável.

Fluxo de quem usa: entrar (Google ou e-mail e senha) → com código de
convite, digitar o código em “Tenho convite” ao criar a conta; sem
código, lista de espera com aprovação → primeiro uso uma vez (nome,
capital, horário, limite) → calendário (Mês e Lista), Valores
e Ajustes.

## Como funciona

- **Dados por pessoa**: documento único `users/{uid}` no Firestore
  (originais, movimentações e ajustes), com cache offline persistente:
  depois de abrir uma vez com internet, abre e registra sem internet
  e sincroniza quando a conexão volta. O service worker precarrega
  também o SDK do Firebase, sem o qual a partida offline não abria.
- **Convite com código, imposto no servidor**: o administrador gera um
  código ligado ao e-mail da pessoa (`inviteCodes/{codigo}`) e passa o
  código para ela. Ela digita em “Tenho convite” ao criar a conta. As
  regras em `firestore.rules` só aceitam o código para aquele e-mail
  confirmado, uma única vez, e só deixam acessar os plantões quem tem
  perfil aprovado. Convite antigo só por e-mail (`invites/{email}`),
  criado antes do código, continua válido. Esconder botão na tela não é
  a proteção; a regra é.
- **Administração**: o administrador aprova e recusa a lista de espera,
  gera código de convite, desativa/reativa contas e, desde a fase 1 do
  desenho de perfis e setores, abre a agenda de cada usuário em
  **simulação fiel completa**, inclusive Valores como a pessoa vê,
  só neste modo do administrador e sem persistência. As regras deixam essa
  leitura um usuário por vez e **não** deixam o administrador gravar
  nem apagar plantão de ninguém.
- **Conta desativada** perde o acesso aos próprios dados na hora; os
  dados ficam guardados e voltam ao reativar.
- **Regras da escala**: original rosa e nunca apagada por movimentação,
  extra azul com origem (vaga aberta, cedido por colega, a confirmar),
  troca roxa, dia cedido tracejado, folga verde. Limite mensal padrão 3
  contando só troca e dia cedido; descanso alerta, nunca impede.
- **Feriados**: nacionais + estaduais e municipais das 27 capitais (base
  inicial com os conhecidos), lista editável nos Ajustes (ocultar da base,
  adicionar próprio). Valor: nacional e estadual como fim de semana,
  municipal como dia de semana, configurável por camada.
- **Previsão de valores**: valor bruto da hora e janela da folha
  (padrão 21 a 20) configuráveis, nascendo em branco. Sem valor da hora, a tela
  mostra só as horas.
- **Backup**: exportar/importar JSON versionado com prévia e confirmação
  (aceita também o backup do aplicativo privado atual, convertendo a
  estrutura), e enviar backup para o Google Drive da própria pessoa
  (escopo `drive.file`: o app só enxerga os arquivos que ele criou).
  Com o Drive configurado e conectado, o backup automático diário pode
  ser ligado nos Ajustes: ao salvar, uma vez por dia, envia sem apagar
  os anteriores. Sem o Client ID do Drive, só o arquivo manual.
  A cópia diária do banco inteiro para o Drive do dono (rotina
  externa) grava o estado em `backups/{uid}` depois de conferir o
  arquivo; a Conta mostra data e hora (Fortaleza) do último backup
  da pessoa e a Administração mostra o de cada conta. Token do Drive vencido no meio do envio reconecta e repete uma vez;
  a conta Google autorizada pode ser conferida e desconectada, e pasta
  duplicada com o mesmo nome usa sempre a mais antiga.
- **Paridade com o aplicativo atual**: exportação `.ics` para o
  calendário do celular, conferência do demonstrativo digitando as
  horas por categoria, auditoria encadeada por hash com verificação
  de integridade (em Conta), histórico com filtros por mês e tipo,
  sugestão de dias vizinhos melhores na simulação, arrastar para
  trocar de mês e lançamento da escala do mês tocando vários dias,
  com prévia antes de gravar.

## Publicar: passo a passo

### 1. Firebase

1. Crie um projeto em <https://console.firebase.google.com> no plano
   gratuito **Spark**.
2. Em **Authentication → Sign-in method**, ligue **Google** e
   **E-mail/senha**.
3. Em **Firestore Database**, crie o banco (modo produção).
4. Em **Configurações do projeto → Seus aplicativos**, registre um
   aplicativo **Web** e copie o objeto de configuração para
   `firebase-config.js`, substituindo todos os `PREENCHER`. Enquanto
   houver `PREENCHER`, o site mostra a tela de configuração pendente.
   A configuração Web não é segredo: quem protege os dados são as regras.
5. Publique as regras: cole o conteúdo de `firestore.rules` em
   **Firestore Database → Regras** e publique (ou use
   `npx firebase deploy --only firestore:rules` com o `firebase.json`
   deste repositório).
6. A cada publicação de versão nova, depois de subir o código, rode
   `node tools/publicar-versao.mjs`: grava a versão em
   `app/versaoPublicada` no servidor e as abas abertas recebem o
   aviso de nova versão na hora, pela escuta, sem checagem periódica.
6. Em **Authentication → Settings → Authorized domains**, adicione o
   domínio do GitHub Pages (ex.: `seu-usuario.github.io`).

### 2. Tornar a primeira conta administradora

Administrador é quem tem um documento em `admins/{uid}`. Esse documento
só nasce pelo console — nem o administrador cria outro pelo aplicativo.

1. Publique o site (passo 4) e entre uma vez com a conta que será administradora
   (Google ou e-mail e senha, confirmando o e-mail). A conta nasce
   pendente, na tela de convite; isso é esperado.
2. No console do Firebase, em **Authentication → Users**, copie o
   **UID** dessa conta.
3. Em **Firestore Database**, crie a coleção `admins` com um documento
   cujo **ID é esse UID** (pode ter um campo qualquer, ex.:
   `criadoEm` com a data).
4. Saia e entre de novo no aplicativo: o cadastro dessa conta vira
   administrador aprovado automaticamente e a aba **Administração**
   aparece, com lista de espera (aprovar/recusar), gerar código de
   convite, contas (aprovar, desativar, reativar) e convites ativos.

Para convidar a primeira pessoa: na aba Administração, gere um
**código de convite** ligado ao e-mail dela e passe o código para ela.
A pessoa cria a conta com aquele e-mail (Google ou conta nova com senha,
confirmando o e-mail), digita o código em “Tenho convite” e a entrada
libera; no primeiro uso, ela pode importar o backup completo do
aplicativo atual, conferindo a prévia antes de gravar. As demais
pessoas pedem entrada na lista de espera e o administrador aprova uma
a uma — é também o que mantém o uso dentro dos limites do plano
gratuito.

### 3. Backup no Drive (opcional, recomendado)

1. No Google Cloud do mesmo projeto, em **APIs e serviços → Tela de
   consentimento OAuth**, configure o aplicativo e adicione os escopos
   `https://www.googleapis.com/auth/drive.file`, `openid`, `email` e
   `profile` (os três últimos só para mostrar qual conta autorizou).
2. Em **Credenciais**, crie um **ID do cliente OAuth** do tipo
   **Aplicativo da Web**, com a origem JavaScript autorizada do site
   (ex.: `https://seu-usuario.github.io`).
3. Cole o Client ID em `DRIVE_CLIENT_ID` no `firebase-config.js`.
   Neste endereço ele já está configurado (28/12/2026, D79): Ajustes
   oferece conectar o Drive da própria pessoa, só com os dados dela.
   Se voltar a `PREENCHER`, os Ajustes explicam que o Drive não está
   configurado e o backup por arquivo continua funcionando.

### 4. GitHub Pages

1. Crie um repositório novo e limpo só para esta versão pública e envie
   estes arquivos para a raiz dele.
2. Em **Settings → Pages**, publique a partir da branch principal, pasta
   raiz. O endereço sai como `https://seu-usuario.github.io/repositorio/`.
3. Confira: sem `firebase-config.js` preenchido, o endereço mostra a tela
   de configuração pendente; preenchido, mostra a tela de entrar.

## Testes

```bash
npm test
```

Regras de negócio, feriados, backup e conferência estática das regras do
Firestore. O teste executável de isolamento (incluindo administrador lendo sem
gravar e conta desativada) roda no emulador; passo a passo em
[`tests/README.md`](tests/README.md). Para conferir localmente:
`npm run servir` e abrir <http://localhost:8000>.

## Estrutura

| Arquivo | O que é |
|---|---|
| `index.html`, `styles.css` | Página única, uma coluna, topo só com o nome |
| `app.js` | Telas e fluxo: entrar, convite/espera, primeiro uso, calendário, valores, ajustes, administração |
| `regras.js` | Regras puras: agenda efetiva, limite, descanso, categoria do dia, janela e previsão |
| `feriados.js` | Feriados nacionais e das capitais por camada, lista editável |
| `backup.js` | Exportar/importar JSON versionado e conversão do backup atual |
| `drive.js` | Backup no Drive da pessoa (Google Identity Services, `drive.file`) |
| `firebase-config.js` | Configuração a preencher antes de publicar |
| `firestore.rules` | Convite, aprovação, isolamento e admin sem acesso a conteúdo |
| `manifest.webmanifest`, `sw.js`, `icons/` | PWA instalável e offline; o nome do cache deriva da versão do `app.js` |
| `tests/` | Testes locais e de isolamento no emulador |

## Versão

Fonte única: `VERSAO` no `app.js`, interna completa no formato
`maior.menor.AAAAMMDD.HHMM.identificador` (America/Sao_Paulo;
identificador é a sequência da publicação registrada no dia,
começando em 1 a cada data, retroativo nas Novidades). A tela mostra
sem a hora: `maior.menor.AAAAMMDD.identificador`, inclusive nas
versões antigas de Novidades, cuja sequência sai da ordem do dia.
A interna completa continua registrada no servidor, na auditoria,
no backup e no feedback. O service worker deriva o nome do cache
dela, sem número manual próprio. O `version` do `package.json`
acompanha o mesmo valor, e o teste do rodapé cobra os dois iguais.

## Limitações conhecidas

- Documento único por pessoa no Firestore (limite de 1 MB por documento):
  folga grande para anos de escala, mas é um teto a conhecer.
- A base de feriados das capitais é inicial, com os conhecidos; feriado
  local muda por lei, por isso a lista é editável e deve ser conferida
  por quem usa. Carnaval (ponto facultativo na maior parte do país) não
  entra como feriado; quem tiver folga nele adiciona nos Ajustes.
- Plano gratuito do Firebase tem limites de leitura, escrita e contas;
  a lista de espera com aprovação é o controle de crescimento.
- Sem servidor próprio: e-mail de confirmação e de troca de senha são os
  padrão do Firebase.
- Nenhum dado pessoal, nome de colega ou valor de contrato nasce no
  código: valores da hora e ajustes começam em branco para cada conta.

## Regressão antes de publicar

Antes de cada publicação oficial: `node tools/agente-regressao.mjs`.
Roda testes locais, roteiro com conta de teste dedicada e clique real
em navegador nos controles seguros do inventário de telas, com
captura e relatório de cobertura. Defeito bloqueia a publicação.
Correção urgente pequena só com `--excecao-urgente "motivo"`,
registrada no relatório.
