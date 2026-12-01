import { NestFactory, Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { INestApplication } from '@nestjs/common';
import type { ServiceConfig } from '../../infrastructure/shared/config.js';
import { log } from '../../infrastructure/shared/context.js';
import { JwtAuthGuard } from './auth.js';
import { correlationMiddleware } from './http.js';
import { ProblemDetailsFilter } from './problem-details.js';

/** Arranque común de la API: correlación, ProblemDetails, JWT, OpenAPI opcional y apagado ordenado. */
export async function startHttp(
  module: unknown,
  config: ServiceConfig,
  title: string,
  onShutdown: () => Promise<void>,
): Promise<INestApplication> {
  const app = await NestFactory.create(module as never, { logger: ['error', 'warn'] });
  app.use(correlationMiddleware);
  app.useGlobalFilters(new ProblemDetailsFilter());
  app.useGlobalGuards(new JwtAuthGuard(app.get(Reflector), config));

  if (config.openApiEnabled) {
    const document = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle(title).setVersion('v1').build());
    SwaggerModule.setup('swagger', app, document, { jsonDocumentUrl: 'openapi/v1.json' });
  }

  const shutdown = async (signal: string) => {
    log.info(`${signal} received, shutting down`);
    await app.close();
    await onShutdown();
    process.exit(0);
  };
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  process.once('SIGINT', () => void shutdown('SIGINT'));

  await app.listen(config.port, '0.0.0.0');
  log.info(`${title} listening on port ${config.port}`);
  return app;
}
