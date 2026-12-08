import { ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { apiReference } from "@scalar/nestjs-api-reference";

import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const keycloakUrl = `${config.getOrThrow<string>("KEYCLOAK_ISSUER")}/protocol/openid-connect`;

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const openApiConfig = new DocumentBuilder()
    .setTitle("Unipvc Hub API")
    .setDescription("API do Unipvc Hub")
    .setVersion("1.0.0")
    .addOAuth2(
      {
        type: "oauth2",
        flows: {
          authorizationCode: {
            authorizationUrl: `${keycloakUrl}/auth`,
            tokenUrl: `${keycloakUrl}/token`,
            scopes: {
              openid: "Identificar o utilizador",
              profile: "Consultar informação básica do perfil",
              email: "Consultar o email",
            },
          },
        },
      },
      "keycloak",
    )
    .addSecurityRequirements("keycloak")
    .build();

  const document = SwaggerModule.createDocument(app, openApiConfig);
  const healthOperation = document.paths["/health"]?.get;
  if (healthOperation) {
    healthOperation.security = [];
  }

  app.use(
    "/docs",
    apiReference({
      content: document,
      authentication: {
        preferredSecurityScheme: "keycloak",
        securitySchemes: {
          keycloak: {
            flows: {
              authorizationCode: {
                "x-scalar-client-id": "unipvc-scalar",
                "x-scalar-redirect-uri":
                  config.getOrThrow<string>("SCALAR_REDIRECT_URI"),
                "x-usePkce": "SHA-256",
                selectedScopes: ["openid", "profile", "email"],
              },
            },
          },
        },
      },
    }),
  );
  const port = Number(config.get<string>("PORT") ?? "3000");

  await app.listen(port);
}

void bootstrap();
