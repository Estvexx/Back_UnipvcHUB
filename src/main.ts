import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { ValidationPipe } from '@nestjs/common';

import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const openApiConfig = new DocumentBuilder()
    .setTitle('Unipvc Hub API')
    .setDescription('API do Unipvc Hub')
    .setVersion('1.0.0')
    .build();

  const document = SwaggerModule.createDocument(app, openApiConfig);

  app.use(
    '/docs',
    apiReference({
      content: document,
    }),
  );

  const port = Number(config.get<string>('PORT') ?? '3000');

  await app.listen(port);
}

void bootstrap();
