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

### Variáveis de ambiente e Render

O `.env.example` distingue as variáveis do backend das usadas apenas pelo
Keycloak/PostgreSQL do `compose.yaml` local e pelas ferramentas de teste/importação.
`KEYCLOAK_ISSUER` e `KEYCLOAK_AUDIENCE` são obrigatórias: o backend usa-as para
validar o emissor e a audiência dos tokens. Os exemplos locais são
`http://localhost:8080/realms/unipvc-hub` e `unipvc-api`, respetivamente.

No serviço de backend do Render, configura:

```dotenv
NODE_ENV=production
MONGODB_URI=<URI_PRIVADA_DO_ATLAS>
UPLOADTHING_TOKEN=<TOKEN_PRIVADO>
KEYCLOAK_ISSUER=https://unipvchubauth.duckdns.org/realms/unipvc-hub
KEYCLOAK_AUDIENCE=unipvc-api
SCALAR_REDIRECT_URI=https://ENDERECO_DO_BACKEND.onrender.com/docs
```

Substitui os marcadores pelos valores reais apenas no ambiente do serviço.
`MONGODB_URI` e `UPLOADTHING_TOKEN` são privados e nunca devem ser enviados para
o frontend ou incluídos no Git. No Render, usa o `PORT` fornecido pela plataforma;
`PORT=3000` é apenas o exemplo de desenvolvimento local.

Não copies o `.env` local inteiro para o Render. O backend usa o Keycloak
externo e não precisa das variáveis do Compose: `KEYCLOAK_DB_PASSWORD`,
`KEYCLOAK_ADMIN_USERNAME`, `KEYCLOAK_ADMIN_PASSWORD`, `KEYCLOAK_REALM`,
`KEYCLOAK_CLIENT` e `UNIPVC_TEST_STAFF_EMAIL`. Não configures também
`POPULATE_ADMIN_TOKEN` nem `MONGODB_TEST_URI` no serviço de produção.

### Scalar e OAuth2

A documentação em `/docs` lê o callback OAuth2 de `SCALAR_REDIRECT_URI`:

- Local: `http://localhost:3000/docs`.
- Render: `https://ENDERECO_DO_BACKEND.onrender.com/docs`.

Define a variável no ambiente do backend e regista o mesmo URL nas
`Valid redirect URIs` do cliente `unipvc-scalar` no Keycloak.
O endereço do Keycloak continua a ser obtido de `KEYCLOAK_ISSUER`.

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

Os anexos são enviados pelo backend para o UploadThing através de UTApi.
Define `UPLOADTHING_TOKEN` no ambiente do backend (ou no `.env` local); no
Render, configura-o como segredo do serviço. Nunca o envies para o frontend
nem o registes. Usa uma aplicação UploadThing com ACL `public-read`.
Não há FileRouter, webhooks, rotas públicas de upload nem fallback para disco.
`NOTES_MAX_IMAGES`, `NOTES_MAX_PDFS`, `NOTES_MAX_FILE_BYTES` e
`NOTES_MAX_TOTAL_BYTES` mantêm os limites de quantidade e tamanho em bytes:
por defeito, 10 imagens, 3 PDFs, 10 MiB por ficheiro e 50 MiB no total.
Só são aceites JPEG, PNG, WebP e PDF, verificando assinatura, MIME e extensão.

As rotas de pré-visualização e download exigem autenticação. O frontend deve
enviar o token ao obter o conteúdo; abrir um URL diretamente no navegador pode
não enviar o header `Authorization`. A verificação do formato usa a assinatura
do ficheiro, não substitui uma análise antivírus nem uma validação integral do
formato. No plano gratuito, os ficheiros também são públicos para quem conhecer
o URL do CDN, mesmo que o apontamento fique indisponível. As autorizações da
API não revogam URLs já conhecidos; os headers da API não protegem o acesso
direto ao CDN.

Para descarregar vários anexos num ZIP, usa `POST /notes/:id/download` com
`{ "attachmentIds": ["<id-do-anexo>"] }`. Para descarregar todos os anexos,
envia `{}` ou omite o corpo. Uma lista vazia é rejeitada; se um dos IDs ou
ficheiros não existir, o pedido falha. Os nomes repetidos são diferenciados no
ZIP. Para descarregar apenas um ficheiro, envia uma lista com o respetivo ID.
O ZIP abre um stream remoto de cada vez, sem acumular os anexos em memória.
Antes de começar verifica a disponibilidade de todos os ficheiros. Falhas de
leitura posteriores interrompem o download, que deve ser repetido.
Fechar o download cancela as leituras remotas; cada ficheiro tem timeout.

#### Estrutura e consistência do armazenamento

- `src/common/files/file-validation.ts`: conteúdo, extensão, MIME e nomes seguros.
- `src/services/uploadthing.service.ts`: SDK, uploads, leitura do CDN, timeouts e
  eliminação; só aceita referências guardadas pelo servidor, com URLs HTTPS
  `https://<app>.ufs.sh/f/<chave>`, sem redirecionamentos ou credenciais na leitura.
- `src/services/note-files.service.ts`: limites de apontamentos, metadados e ZIP.
- `src/services/marketplace-files.service.ts`: regras específicas das fotografias.
- Services de negócio: permissões e associação dos metadados pelos repositórios.
  MongoDB guarda a chave do fornecedor, URL público estável, nome, MIME e tamanho;
  os contratos públicos continuam a omitir as chaves e URLs do fornecedor.

Um upload parcial ou uma falha de persistência tenta eliminar apenas os novos
ficheiros dessa operação. Depois de confirmar a alteração no MongoDB, a limpeza
de ficheiros antigos nunca elimina os novos. Adições e remoções de anexos usam
controlo de versão para evitar ultrapassar limites ou remover o último anexo
em pedidos concorrentes. As chamadas remotas ficam fora dos callbacks de
transações MongoDB.

Se uma eliminação remota falhar depois da gravação, a API responde com HTTP 502
e indica que a alteração foi guardada mas a limpeza está pendente. Consulta
primeiro o estado atualizado pela API antes de repetir a operação. O log
`Eliminação remota pendente` identifica `operation` e `pendingStorageKeys`:
um operador deve confirmar que essas chaves já não estão referenciadas e
eliminá-las no painel do UploadThing. Falhas de compensação também são registadas,
mas preservam o erro original do pedido. Protege e conserva estes logs.
Não há atomicidade distribuída, filas ou reconciliação automática; uma paragem
abrupta ou resposta perdida pode deixar ficheiros órfãos cuja identificação
exige comparar o armazenamento com as referências da base de dados.

Os ficheiros locais antigos e backups não são eliminados. A configuração
`*_UPLOAD_DIR` deixou de ser usada. Não há migração automática: bases antigas
com UUIDs/caminhos locais precisam de uma migração explícita antes da implantação.
Preserva `uploads/` e associações antigas até essa decisão; não basta copiar a
base MongoDB para recuperar os conteúdos.

Os testes de armazenamento simulam o fornecedor e o CDN; os testes HTTP isolados usam
repositórios simulados, sem carregar o `.env`, contactar Atlas ou UploadThing.
O e2e de marketplace com MongoDB também substitui o fornecedor e continua a
exigir um `MONGODB_TEST_URI` seguro, separado da aplicação.
Os testes em `test/notes/integration/` verificam as adições e remoções
concorrentes e a eliminação transacional com bases descartáveis próprias.
Executa-os apenas num replica set dedicado, nunca no Atlas da aplicação.

Verifica também `npm audit --omit=dev` antes de implantar. O SDK
`uploadthing@7.7.4` fixa versões antigas de `effect` e `@effect/platform`.
Os overrides em `package.json`, restritos à árvore do UploadThing, usam
`effect@3.22.2` e `@effect/platform@0.97.2` para corrigir os avisos conhecidos
dessas dependências. Os testes de contrato exercitam uploads e eliminações
com o SDK instalado e transporte HTTP simulado. Revê estes overrides ao
atualizar o SDK; não foi aplicado `npm audit fix` às restantes dependências.

Verificação manual: publicar com imagens e PDFs, testar limites e tipos
inválidos, autorizações de autor e administrador, filtros, pré-visualização e
download, desativação de disciplina/curso/polo, reativação administrativa e
remoção de anexos e apontamentos.

### MongoDB e transações

#### Ligação ao MongoDB Atlas

O backend usa MongoDB Atlas através de `MONGODB_URI`. O `compose.yaml`
mantém apenas o Keycloak e o respetivo PostgreSQL locais; já não fornece
MongoDB para desenvolvimento ou testes.

Configura `MONGODB_URI` no ambiente ou no `.env` local com a URI fornecida
pelo Atlas, indicando a base da aplicação. O exemplo em `.env.example` contém
apenas marcadores fictícios. Usa as opções fornecidas pelo Atlas, sem impor
o nome do antigo replica set local. Codifica os caracteres especiais das
credenciais na URI e garante que o utilizador da base de dados tem as
permissões necessárias e que o IP do backend está autorizado no Atlas.
Não partilhes nem registes a URI.

O Atlas suporta as transações usadas pela aplicação; sessões, cascatas,
atomicidade, índices e validações continuam necessários.

A remoção do serviço MongoDB do Compose não elimina volumes nem contentores
existentes. Preserva os dados locais antigos e as cópias de segurança para
eventual recuperação, bem como os anexos em `uploads/`. Não uses
`docker compose down -v`: esse comando remove os volumes, incluindo o do
PostgreSQL do Keycloak.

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

O projeto já não fornece um MongoDB local para estes testes. Disponibiliza
um replica set dedicado a testes e define `MONGODB_TEST_URI` no ambiente do
processo; não dependas apenas do `.env`, pois os testes de repositórios não
o carregam. Não executes estes testes no Atlas da aplicação, mesmo indicando
outro nome de base: criam índices e dados e removem bases temporárias.
`npm run test:all` também exige este destino de teste seguro.

O índice único `school_name_unique_insensitive` requer collation portuguesa de
força 1. Em bases existentes, verifica duplicados e o índice instalado antes
de o criar ou alterar: a alteração do schema não substitui índices antigos.

A desativação de polos usa transações para evitar alterações parciais.
A cascata desativa os cursos ativos e as suas disciplinas, bem como os
espaços do polo. O restauro reativa apenas o polo.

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

### Espaços e condições em tempo real

`GET /spaces` lista os espaços ativos, com paginação, filtros `schoolId` e
`type` e ordenação por nome por defeito. `GET /spaces/:id` devolve a ficha.
Estudantes (`user` com perfil completo), `staff` e `admin` podem consultar qualquer
polo e indicar condições por Socket.IO. A ficha continua a ser gerida por HTTP;
a rota `PATCH /spaces/:id/conditions` foi removida.
Cada campo indicado recebe a hora do MongoDB em `reportedAt` (ex.: `reportedAt.noise`);
campos omitidos mantêm o valor e a hora anteriores. Pedidos vazios e `null`
são rejeitados. Uma condição desconhecida ou de outro dia de Lisboa é devolvida
como `null`, com data `null`; isto inclui dados antigos sem data por condição.

`staff` e `admin` podem criar (`POST /spaces`), editar (`PATCH /spaces/:id`),
desativar (`DELETE /spaces/:id`), consultar também os desativados (`GET /spaces/all`)
e restaurar (`PATCH /spaces/:id/restore`). O polo da ficha não muda. O restauro
exige polo ativo e limpa as condições; `closed` não desativa a ficha.

No cliente, ligar ao namespace Socket.IO `/spaces` com `auth: { token }` (JWT
sem `Bearer`). Registar os listeners antes de ligar. Em cada `connect`, incluindo
reconexões, carregar a lista ou ficha por HTTP. Para indicar condições, emitir
`space:updateConditions` com `spaceId` e um ou vários campos: `occupancy` (inteiro
de 0 a 100), `noise` (`low`, `medium`, `high`), `wifi` (`poor`, `medium`, `good`,
`excellent`) e `status` (`open`, `closed`). IDs inválidos, campos extra, valores
`null` e pedidos sem condições são rejeitados.

```javascript
const result = await socket.timeout(5000).emitWithAck('space:updateConditions', {
  spaceId: idDoEspaco,
  occupancy: 0,
  noise: 'low',
});
if (!result.ok) {
  console.error(result.error.message);
}
```

A confirmação é `{ ok: true, data }` ou
`{ ok: false, error: { statusCode, message } }`; `message` pode ser um texto ou
uma lista de mensagens de validação. Sem callback, o resultado chega pelo evento
`space:conditionsResult`. Um timeout não garante que a escrita não ocorreu:
voltar a consultar antes de repetir o envio.

Depois de guardar, `space:conditionsChanged` é enviado aos clientes autorizados,
incluindo o remetente. O payload contém `spaceId`, `occupancy`, `noise`, `wifi`,
`status`, `reportedAt` e `updated_at`, sem a restante ficha do espaço. As datas
são strings ISO e as condições desconhecidas ou expiradas são `null`.
O frontend aplica os valores diretamente, sem um GET por alteração, e deve
comparar `reportedAt` por campo para não substituir uma indicação mais recente
por uma antiga em atualizações concorrentes ou consultas HTTP sobrepostas.
Tratar a confirmação e o evento de forma idempotente: ambos incluem os mesmos
dados. A sessão e as permissões são verificadas em cada alteração e antes da
difusão; sessões inválidas não recebem os valores.

À meia-noite de `Europe/Lisbon`, `spaces:dayChanged` avisa o cliente para limpar
as condições do dia anterior ou recarregar os dados visíveis por HTTP.
Como no marketplace, a distribuição dos eventos é local à instância do backend.

A criação e o restauro usam transações no replica set para coordenar com a
desativação do polo. Antes de servir pedidos, resolver eventuais duplicados
(incluindo espaços desativados) e garantir que o índice existe, sobretudo se
`autoIndex` estiver desligado:

```javascript
db.spaces.createIndex(
  { schoolId: 1, building: 1, floor: 1, name: 1 },
  { unique: true, collation: { locale: 'pt', strength: 2 } }
)
```

A comparação do nome e edifício ignora maiúsculas, mas distingue acentos.
Edifício e piso omitidos ocupam a mesma posição no índice que valores nulos.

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
# Marketplace

O marketplace permite publicar ofertas e pedidos de bens materiais e negociar
por chat. Todas as rotas exigem autenticação e perfil completo, de acordo com
os guards globais. Os códigos são:

- `kind`: `offer` (oferta) ou `request` (pedido).
- `type`: `sale` (venda/compra), `donation` (doação) ou `loan` (empréstimo).
- `category`: `books`, `electronics`, `academic-material`, `furniture`,
  `other`.
- `condition`: `new`, `like-new`, `good`, `fair`, `needs-repair`.
- `status`: `active`, `completed`, `removed`.

Uma oferta exige condição e entre uma e três fotografias. Uma oferta de venda
exige `priceCents`, inteiro superior a zero; nas restantes modalidades não
existe preço. Os pedidos não aceitam condição, preço nem fotografias. Título e
descrição são obrigatórios. Não se pode alterar o tipo nem a modalidade após
criação. Só o autor pode editar; o autor e os administradores podem concluir ou
retirar. O fecho é definitivo.

### API HTTP

- `POST /marketplace/listings`: `multipart/form-data`, com os campos da
  publicação e ficheiros repetidos em `images`.
- `GET /marketplace/listings`: pesquisa paginada de publicações abertas;
  aceita `page`, `limit`, `search`, `kind`, `type` e `category`. A pesquisa
  textual ignora diferenças de maiúsculas, mas não de acentos. A ordenação é por
  data de criação descendente, com desempate por identificador.
- `GET /marketplace/listings/me`: publicações próprias abertas e concluídas.
- `GET /marketplace/listings/:id`: detalhe de uma publicação visível.
- `PATCH /marketplace/listings/:id`: alteração parcial dos dados editáveis;
  `null` e pedidos vazios são rejeitados.
- `PUT /marketplace/listings/:id/images`: substitui **todas** as fotografias
  por uma a três imagens enviadas no campo `images`.
- `GET /marketplace/listings/:id/images/:index`: obtém a fotografia, com
  índice a começar em zero e as mesmas regras de acesso à publicação.
- `POST /marketplace/listings/:id/complete`: conclui a publicação.
- `DELETE /marketplace/listings/:id`: retira a publicação.
- `POST /marketplace/listings/:id/conversations`: inicia ou reutiliza uma
  conversa com o autor, apenas enquanto a publicação estiver aberta.
- `GET /marketplace/conversations`, `GET /marketplace/conversations/:id` e
  `GET /marketplace/conversations/:id/messages`: conversas e histórico do
  participante autenticado. As listagens aceitam `page` e `limit`; as mensagens
  são ordenadas da mais recente para a mais antiga.

As publicações concluídas só são acessíveis ao autor e aos participantes em
conversas associadas. As retiradas não são acessíveis. Em ambos os casos, as
conversas existentes continuam a permitir mensagens; numa conversa associada a
uma publicação retirada, `listing` é `null`. Não é possível contactar o
próprio autor nem iniciar novas conversas após o fecho.

### Chat em tempo real

Ligar ao namespace Socket.IO `/marketplace` com o JWT no campo
`auth: { token: '<access_token>' }` do handshake, sem o prefixo `Bearer`. O
servidor valida a sessão e o perfil no handshake e novamente ao processar e
distribuir mensagens. Não são registados tokens nem conteúdos de mensagens.

O cliente emite `message:send` com
`{ conversationId: '<id>', text: 'Olá!' }`. O servidor valida a participação,
remove espaços no início e fim, rejeita texto vazio ou com mais de 500
caracteres e guarda a mensagem antes de emitir `message:new` aos participantes
ligados, incluindo o remetente. O evento contém `id`, `conversationId`,
`senderId`, `text` e `created_at`. Erros de envio produzem `message:error` com
uma mensagem genérica. Não existe confirmação de entrega, indicador de leitura
ou notificação para utilizadores desligados; estes consultam o histórico HTTP.
O acesso direto à base de dados permite ler as mensagens.

A distribuição em tempo real é local à instância do servidor; para várias
instâncias é necessário implementar um mecanismo de distribuição partilhado
antes de as usar em produção.

### Armazenamento e índices

As imagens usam o mesmo UploadThing configurado para os apontamentos, sem
depender do disco persistente do Render. São aceites uma a três imagens JPEG,
PNG ou WebP, até 10 MiB por ficheiro (até 30 MiB por pedido), verificando extensão,
MIME e assinatura. Aplicam-se os limites do plano do fornecedor.
A API mantém as rotas autenticadas de imagens e os headers de segurança;
os URLs diretos do CDN são públicos. Retirar ou concluir uma publicação mantém
as imagens armazenadas, como anteriormente; a substituição elimina as antigas
apenas depois de guardar as novas referências. Aplica-se a política de falhas
e recuperação manual descrita na secção de apontamentos.

As operações transacionais de conversas exigem MongoDB em **replica set**.
Garante que as coleções e índices são criados antes de receber pedidos,
especialmente quando `autoIndex` está desativado. Em particular, cria o índice
único `{ listingId: 1, participantId: 1 }` em `marketplace_conversations`;
os restantes índices estão definidos nos respetivos schemas. O índice único
impede duplicações em pedidos simultâneos. A coleção antiga `requests` já não
é utilizada pelo marketplace e não é eliminada automaticamente.

Por exemplo, com `mongosh` ligado à base de dados da aplicação:

```javascript
db.marketplace_conversations.createIndex(
  { listingId: 1, participantId: 1 },
  { unique: true }
)
db.marketplace_conversations.createIndex({ ownerId: 1, updated_at: -1, _id: -1 })
db.marketplace_conversations.createIndex({ participantId: 1, updated_at: -1, _id: -1 })
db.marketplace_messages.createIndex({ conversationId: 1, created_at: 1, _id: 1 })
db.listings.createIndex({ status: 1, created_at: -1, _id: -1 })
db.listings.createIndex({ ownerId: 1, status: 1, created_at: -1, _id: -1 })
```
