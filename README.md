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

### MongoDB e transações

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
