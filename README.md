
# CrazyStack Typescript Node.js - Sistema de Agendamentos Online 🚀

Este repositório faz parte do bootcamp **CrazyStack** do **DevDoido** e implementa uma API completa para gerenciamento de agendamentos online utilizando **Node.js**. O projeto foi desenvolvido com foco em escalabilidade, segurança e alta performance.

## Sumário 📚

- [Tecnologias Utilizadas](#tecnologias-utilizadas)
- [Requisitos](#requisitos)
- [Instalação](#instalação)
- [Configuração](#configuração)
- [Comandos Disponíveis](#comandos-disponíveis)
- [Scripts de Teste](#scripts-de-teste)
- [Contribuição](#contribuição)
- [Licença](#licença)

## Tecnologias Utilizadas 🛠️

Este projeto utiliza as seguintes tecnologias:

- **Node.js** 🟢 para a criação do servidor.
- **Fastify** ⚡ como framework de servidor web, com suporte a WebSockets.
- **MongoDB/PostgreSQL** 🐱‍💻 para banco de dados não relacional ou relacional, você escolhe!
- **RabbitMQ** 🐻 para processamento de jobs paralelos via mensageria
- **Redis** 🧊 (via IORedis) para gerenciamento de cache.
- **JWT (JsonWebToken)** 🔐 para autenticação e autorização.
- **Axios** 📦 para requisições HTTP.
- **Stripe** 💳, **Woovi (PIX)** 💸 e **Pagar.me** 💵 para integração com pagamentos.

## Requisitos ✅

- Node.js v20+
- MongoDB
- Redis
- Kafka ou RabbitMQ

## Instalação 🛠️

1. Clone o repositório:

   ```bash
   git clone https://github.com/gumiranda/CrazyStackNodeJs.git
   ```

2. Acesse a pasta do projeto:

   ```bash
   cd CrazyStackNodeJs
   ```

3. Instale as dependências:

   ```bash
   yarn
   ```

4. Compile o projeto (caso esteja usando TypeScript):

```bash
  yarn build
```

5. Rode o projeto:

```bash
  yarn start
```

## Configuração ⚙️

Copie o exemplo e preencha os valores. Cada variável está explicada no próprio arquivo:

```bash
cp .env-example .env                   # MongoDB (padrão)
cp .env-exemplo-postgres-rabbit .env   # PostgreSQL
```

Com `NODE_ENV=production` a API não sobe se faltar uma variável obrigatória, se um segredo ainda for o do exemplo ou se os dois segredos JWT forem iguais.

- **MongoDB**: precisa ser *replica set* (o Atlas já é), porque agendamentos, pagamentos e cadastro usam transações. Os índices são criados quando a API sobe. Se os dados antigos violarem um índice único, a API sobe, avisa no log qual índice faltou e o banco continua sem essa proteção até os dados serem corrigidos.
- **PostgreSQL**: em um banco novo rode o `scripts.sql` inteiro. Em um banco que já existe rode só o bloco `INTEGRIDADE`, no fim do arquivo; ele pode ser repetido.
- **RabbitMQ / Kafka**: a API cria as filas e os tópicos. Uma mensagem que falha 5 vezes vai para `<fila>.dead`. O cadastro funciona com o broker fora do ar: os eventos ficam em `outbox` e são entregues quando ele volta.
- **Redis**: opcional, é só cache.

## Comandos Disponíveis 🖥️

- `yarn start`: Inicia a API em produção.
- `yarn build`: Remove a pasta `dist` e compila o TypeScript.
- `yarn test`: Executa os testes com o Jest.
- `yarn lint`: Verifica o código com o ESLint.
- `yarn typecheck`: Verifica os tipos sem compilar.
- `yarn format`: Formata o código utilizando Prettier.
- `yarn generate`: Executa o Plop para gerar componentes ou rotas automaticamente.

## Scripts de Teste 🧪

Nenhum teste lê o seu `.env`. O Jest baixa e sobe um MongoDB em memória, cada arquivo usa um banco próprio, e a suíte para se o endereço não for o desse banco.

- `yarn test:spec`: testes unitários (`*.spec.ts`).
- `yarn test:db`: repositórios com MongoDB (`*.specdb.ts`).
- `yarn test:t`: rotas com MongoDB (`*.test.ts`), incluindo os cenários de aceite em `routes/acceptance`.
- `yarn test:all`: os três acima.
- `yarn test:v`: testes com output detalhado.

Com serviços reais e descartáveis (precisa do Docker):

```bash
docker compose -f docker-compose.test.yml up -d --wait
yarn test:external   # RabbitMQ, Kafka e Redis: queda, retorno, reentrega e dead-letter
yarn test:postgres   # os mesmos cenários de aceite, em PostgreSQL
docker compose -f docker-compose.test.yml down
```


## Atualizando uma Instalação que Já Existe 🔄

Faça um backup antes. Nada aqui é executado automaticamente, exceto os índices do MongoDB.

1. **Variáveis**: compare o seu `.env` com o `.env-example`. Em produção a API não inicia se faltar alguma obrigatória, e mostra quais são.
2. **MongoDB**: os índices são criados quando a API inicia. Se aparecer `ATTENTION: the index ... was not created` no log, existem dados duplicados (por exemplo, dois usuários com o mesmo e-mail): corrija e reinicie. Sem o índice, a regra não é garantida.
3. **PostgreSQL**: rode o `scripts.sql` a partir da linha `-- INTEGRIDADE`. Esse bloco pode ser repetido.
4. **Contas vinculadas antigas**: `profissional<e-mail do dono>` e `cliente<e-mail do dono>` eram criadas sem senha e não conseguiam entrar. Para que usem a mesma senha do dono:

```js
// mongosh
db.users.find({ password: "", email: /^(profissional|cliente)/ }).forEach((account) => {
  const owner = db.users.findOne({
    _id: { $in: [account.myOwnerId, ObjectId.isValid(account.myOwnerId) ? new ObjectId(String(account.myOwnerId)) : null] },
    role: "owner",
  });
  if (owner?.password && account.email.replace(/^(profissional|cliente)/, "") === owner.email) {
    db.users.updateOne({ _id: account._id }, { $set: { password: owner.password } });
  }
});
```

```sql
-- PostgreSQL
UPDATE users account SET password = owner.password
FROM users owner
WHERE account.password = '' AND owner.password <> '' AND owner.role = 'owner'
  AND account."myOwnerId"::text = owner."_id"::text
  AND account.email IN ('profissional' || owner.email, 'cliente' || owner.email);
```

5. **Links de verificação de e-mail** enviados antes da atualização deixam de valer: o usuário pede um novo.

# Deploy da sua PRÓPRIA API Node.js

## Passo a Passo

### 1. Clonar o Template
- Clone o template do projeto a partir do repositório: [CrazyStackNodeJs](https://github.com/gumiranda/CrazyStackNodeJs)

### 2. Instalação das Dependências
- Baixe o repositório
- Rode o comando:
  ```bash
  yarn
  ```
- Crie o arquivo `.env` a partir do arquivo `.env-example`

---

## Configuração do Banco de Dados não relacional

### 3. Criar Conta no MongoDB Atlas
- Acesse: [MongoDB Atlas](https://www.mongodb.com/lp/cloud/atlas/try4-reg)
- Crie sua conta e um novo cluster.
- Permita acesso de qualquer IP através do link:
  [Network Access](https://cloud.mongodb.com/v2/67dfe86414db796e800078bc#/security/network/accessList/addToAccessList)

### 4. Variáveis de Ambiente para o MongoDB
- Defina as seguintes variáveis no arquivo `.env`:
  ```bash
  DATABASE=mongodb
  MONGO_URL_PROD=<URL do banco>
  ```

---

## Configuração do RabbitMQ

### 5. Criar Conta no CloudAMQP
- Acesse: [CloudAMQP](https://customer.cloudamqp.com/signup)
- Crie uma nova instância: [Create Instance](https://customer.cloudamqp.com/instance/create)
- Atualize o arquivo `.env` com a variável:
  ```bash
  RABBITMQ_URL=<URL do RabbitMQ>
  ```

### 6. Filas
- Não é preciso criar nada: a API cria as filas `newOwner`, `sendEmailVerification`, `resendEmailVerification`, `updatePosition` e `routeDriverFinished`, com as de nova tentativa e as `.dead`.

---

## Autenticação com JWT

### 7. Gerar Secret JWT
- Gere dois segredos diferentes, `JWT_SECRET` e `JWT_REFRESH_SECRET`, na sua máquina:
  ```bash
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```

---

## Armazenamento na Cloudflare R2

### 8. Criar Conta na Cloudflare
- Acesse: [Cloudflare](https://dash.cloudflare.com/login)
- Crie um bucket no armazenamento R2
- Gere um token de API com permissão de leitura/gravação

### 9. Variáveis de Ambiente Cloudflare R2
- Adicione ao arquivo `.env`:
  ```bash
  CLOUDFLARE_R2_SECRET_ACCESS_KEY=<Chave de acesso secreta>
  CLOUDFLARE_R2_BUCKET_NAME=<Nome do bucket>
  CLOUDFLARE_R2_ACCESS_KEY_ID=<ID da chave de acesso>
  CLOUDFLARE_R2_ACCOUNT_ID=<ID da conta>
  ```

---

## Outras Integrações

### 10. Configurar Resend
- Acesse: [Resend API Keys](https://resend.com/api-keys)
- Crie uma chave de API e adicione ao `.env`

### 11. Configurar Google Maps API
- Acesse: [Google Maps API](https://console.cloud.google.com/apis/credentials)
- Crie uma chave de API e adicione ao `.env`:
  ```bash
  GOOGLE_MAPS_API_KEY=<Sua chave de API>
  ```

### 12. Configurar Redis no Upstash
- Acesse: [Upstash](https://console.upstash.com/login)
- Crie um banco de dados e adicione ao `.env`:
  ```bash
  REDIS_URL=<URL do Redis>
  REDIS_PASSWORD=<Senha do Redis>
  ```

---

## Deploy no Fly.io

### 13. Criar Conta no Fly.io
- Acesse: [Fly.io](https://fly.io/dashboard/personal/new-launch)
- Adicione um cartão de crédito e conecte o GitHub
- Rode o comando para instalar o Flyctl:
  ```bash
  brew install flyctl
  ```
- Lance a aplicação:
  ```bash
  fly launch
  fly deploy
  ```

---

## Configuração do PIX na Woovi

### 14. Criar Conta na Woovi
- Acesse: [Woovi](https://app.woovi.com/home/start)
- Crie um novo webhook com o evento de cobrança paga
- Adicione o `WOOVI_KEY` ao arquivo `.env`
- Crie a webhook de cobrança paga apontando pra url do fly.io no endpoint `/api/webhooks/add`
- Atualize o env com a variável `WOOVI_WEBHOOK_SECRET`: o mesmo valor do campo de autorização do webhook. A API recusa eventos sem a assinatura da Woovi ou com outro segredo.

---

## Teste da API
- Verifique se a API está funcionando acessando a URL de documentação:
  ```bash
  fly open /docs
  ```

## Criando Usuário no Swagger
- Acesse o Swagger da aplicação e crie um novo usuário para testar a configuração no /signup.


## Contribuição 🤝

Contribuições são bem-vindas! Se você deseja melhorar este projeto, sinta-se à vontade para abrir uma *issue* ou enviar um *pull request*.

## Licença 📜

Este projeto está licenciado sob a Licença MIT. Consulte o arquivo [LICENSE](./LICENSE) para mais detalhes.
