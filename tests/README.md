# Testes

## Testes locais (sem emulador)

```bash
npm test
```

Roda as regras de negócio (agenda, limite, descanso, feriados, janela,
previsão), a conversão de backup (formato público e formato do aplicativo
atual) e a conferência estática do `firestore.rules`. O teste executável
de isolamento é pulado e relatado como pulado quando não há emulador.

## Teste de isolamento no emulador do Firestore

Prova, com contas de mentira, que: aprovada só acessa os próprios
plantões; pendente e desativada não acessam nem os próprios; ninguém se
aprova sem convite; convidada resgata o convite; a lista de espera só
aceita o próprio pedido; o administrador aprova, recusa, convida e
desativa e lê a agenda de cada usuário em somente leitura, sem gravar plantão de ninguém; e nem o
administrador cria outro administrador pelo aplicativo.

Pré-requisitos: Java (o emulador do Firestore pede), Node e os pacotes de
teste. Na raiz do repositório:

```bash
npm install --save-dev firebase @firebase/rules-unit-testing firebase-tools
npx firebase emulators:exec --only firestore --project meus-plantoes-teste "npm test"
```

O `firebase.json` já aponta as regras e a porta do emulador. Rode este
teste antes de liberar qualquer mudança no `firestore.rules`.
