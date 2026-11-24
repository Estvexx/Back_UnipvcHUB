<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

### Biome

Executa `npm run biome:check` para verificar o código sem o alterar. Para
formatar os ficheiros abrangidos pela configuração, usa `npm run biome:format`;
este comando modifica ficheiros, incluindo testes. `npm run format` formata
apenas `src/` e `test/` com o Biome. O ESLint mantém-se disponível em separado.

O parser aceita os decorators de parâmetros usados pelo NestJS. A organização
automática de imports e a regra `useImportType` estão desativadas: classes utilizadas na injeção de
dependências ou como DTOs precisam de imports normais para os metadados em
tempo de execução, não de `import type`.

### Importação de dados académicos

O scraper em `scraper/` produz `unipvc_dados.json`, incluído no repositório.
Para importar esse ficheiro, inicia o backend e o Keycloak, obtém um token
Keycloak de um utilizador com papel `admin` para o cliente da API e coloca-o
em `POPULATE_ADMIN_TOKEN` no `.env` local. Não partilhes o token.

Na pasta `backend`, executa `npm run populate`. O comando usa a porta `PORT`
do `.env` (por defeito, 3000), cria ou reutiliza polos, cursos e disciplinas
pela API e apresenta um relatório. Não executa o scraper nem apaga ou atualiza
dados. Conflitos e registos inativos são reportados; os respetivos dependentes
são ignorados. Se a autenticação ou ligação falhar, a importação para; corrige
o problema e volta a executar. Erros individuais produzem um código de saída
não zero. O token pode expirar durante a importação e terá de ser renovado.

Os códigos dos cursos são siglas internas, não códigos oficiais da DGES.
As disciplinas anuais são representadas no semestre 1. Os dados rejeitados
pelas validações da API são indicados no relatório.

### Apontamentos e anexos

Os anexos são guardados localmente em `uploads/notes` por defeito. A pasta
fica fora do Git e deve ser preservada e incluída nas cópias de segurança.
`NOTES_UPLOAD_DIR`, `NOTES_MAX_IMAGES`, `NOTES_MAX_PDFS`,
`NOTES_MAX_FILE_BYTES` e `NOTES_MAX_TOTAL_BYTES` configuram o diretório e os
limites; os valores de tamanho são expressos em bytes. Só são aceites imagens
JPEG, PNG e WebP e ficheiros PDF. O backend corre na máquina; se for colocado
num contentor, é necessário montar um volume persistente para os anexos.

As rotas de pré-visualização e download exigem autenticação. O frontend deve
enviar o token ao obter o conteúdo; abrir um URL diretamente no navegador pode
não enviar o header `Authorization`. A verificação do formato usa a assinatura
do ficheiro, não substitui uma análise antivírus. Falhas de armazenamento podem
deixar ficheiros órfãos ou remoções parciais; não há reconciliação automática.

Para descarregar vários anexos num ZIP, usa `POST /notes/:id/download` com
`{ "attachmentIds": ["<id-do-anexo>"] }`. Para descarregar todos os anexos,
envia `{}` ou omite o corpo. Uma lista vazia é rejeitada; se um dos IDs ou
ficheiros não existir, o pedido falha. Os nomes repetidos são diferenciados no
ZIP. Para descarregar apenas um ficheiro, envia uma lista com o respetivo ID.

Verificação manual: publicar com imagens e PDFs, testar limites e tipos
inválidos, autorizações de autor e administrador, filtros, pré-visualização e
download, desativação de disciplina/curso/polo, reativação administrativa e
remoção de anexos e apontamentos.

### MongoDB e transações

#### Pedidos de apontamentos

Os pedidos usam `note_requests` e as ligações aos apontamentos usam
`request_notes`; não alteram a coleção `requests` dos anúncios. As rotas
`/note-requests` permitem criar e listar pedidos, e `/note-requests/me` lista
os próprios. O detalhe, a edição e a desativação usam `/note-requests/:id`.
As respostas são listadas em `GET /note-requests/:id/notes`; usa
`POST` ou `DELETE /note-requests/:id/notes/:noteId` para gerir uma associação.
Também é possível enviar `requestId` ao publicar uma note.

As transações exigem um replica set MongoDB. Antes de disponibilizar a API,
garante a criação dos índices dos schemas, nomeadamente o índice único
`{ requestId: 1, noteId: 1 }` em `request_notes`. Se a criação automática de
índices estiver desativada, cria-os no processo de implantação. Caso já existam
associações duplicadas, resolve-as antes de criar o índice único.
Para os testes de integração, define `MONGODB_TEST_URI` com uma base de teste
cujo nome termina em `_test`; os testes exigem um replica set.

#### Testes de polos

`npm test -- --runInBand` executa os testes unitários; para executar apenas os
de polos, usa `npm test -- --runInBand test/schools/unit`. Os testes de
integração usam um MongoDB real com replica set e são executados com
`npm run test:integration`; `npm run test:all` executa ambos os conjuntos.

Define `MONGODB_TEST_URI` no ambiente com uma URI de teste cujo nome de base
termine em `_test` e com as credenciais e opções necessárias para o replica
set. Não uses a URI da aplicação. Os testes criam uma base temporária própria
com um nome aleatório e removem apenas essa base no fim; o utilizador do
MongoDB tem de ter permissões para criar e remover essa base. Se a ligação ou
o processo terminar inesperadamente, poderá ser necessário removê-la
manualmente. Não partilhes nem registes a URI se contiver credenciais.

O índice único `school_name_unique_insensitive` requer collation portuguesa de
força 1. Em bases existentes, verifica duplicados e o índice instalado antes
de o criar ou alterar: a alteração do schema não substitui índices antigos.

A desativação de polos usa transações para evitar alterações parciais. O
`compose.yaml` configura um replica set local de um único membro, preservando
o volume `mongo_data` e a autenticação. A cascata desativa os cursos ativos e
as suas disciplinas, bem como os espaços do polo. O restauro reativa apenas o
polo.

Antes de arrancar:

1. Define `MONGO_REPLICA_KEY` no `.env` com uma chave aleatória base64 de
   64 a 1024 caracteres. Por exemplo, gera-a localmente com
   `openssl rand -base64 756` e coloca o resultado numa única linha. Não
   partilhes nem registes a chave.
2. Acrescenta `replicaSet=rs0` à `MONGODB_URI` no `.env`, como no
   `.env.example`. A configuração anunciada usa `127.0.0.1` e destina-se ao
   backend executado na máquina, não noutro contentor.
3. Executa `docker compose up -d mongo` e aguarda que o serviço fique
   saudável com `docker compose ps`. A inicialização é automática e não
   remove o volume. Mantém as credenciais do MongoDB já existente.

A chave é criada num ficheiro temporário com permissões restritas em cada
arranque. Não uses `docker compose down -v`: esse comando remove os volumes.

Os espaços antigos sem o campo `active` são considerados ativos pela cascata.
Os novos tipos de formação aceites em `Course.degree` são `CTeSP`,
`Licenciatura`, `Mestrado` e `Doutoramento`; dados existentes com outros
valores devem ser revistos antes de serem atualizados com validação.

O nome de um curso é único por polo, e o nome de uma disciplina é único por
curso, ignorando maiúsculas e acentos. Numa base de dados criada com o schema
anterior, verifica os índices da coleção `courses`: o antigo índice único
global `name_1`, se existir, tem de ser removido manualmente para permitir o
mesmo nome em polos diferentes. Confirma também que os novos índices únicos
foram criados. A alteração dos schemas não remove automaticamente os antigos
campos `sourceUrl` e `planYear` de documentos já existentes.

Quando forem implementadas consultas de notas, estas devem excluir notas de
disciplinas inativas. Novas operações de escrita em cursos, disciplinas e
espaços devem coordenar-se com o estado do polo para evitar criações
concorrentes durante a cascata.

### Perfil de utilizador

O Keycloak gere a autenticação e as credenciais. O token de acesso validado
tem de incluir `sub`, `preferred_username` e `email` para criar o perfil local;
configura os mappers do cliente Keycloak para disponibilizar estas claims.
Os papéis são lidos dos papéis do cliente configurado em `KEYCLOAK_AUDIENCE`.

Após autenticação, os estudantes sem perfil podem consultar polos e cursos
ativos e usar `GET /users/me` e `POST /users/me`. Para completar o perfil,
enviam `courseId`, `academicYear` (1 a 6) e `isErasmus` (booleano).
`GET /users/me` devolve 404 até o perfil existir; as restantes operações
protegidas devolvem 403 enquanto o perfil não estiver completo. Depois,
`PATCH /users/me` permite alterar os dados académicos. Contas `staff` e `admin`
recebem automaticamente um perfil local sem dados académicos.

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
