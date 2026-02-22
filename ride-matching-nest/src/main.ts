import * as dotenv from 'dotenv';
dotenv.config();

// ── OpenTelemetry must be loaded FIRST — before any other import ────
import './observability/tracing';

import { NestFactory } from '@nestjs/core';
import { ExceptionFilter, Catch, ArgumentsHost } from '@nestjs/common';
import { AppModule } from './app.module';
import { StructuredLoggerService } from './observability/structured-logger.service';
import { validateEnv } from './config/env.validation';

async function bootstrap() {
  // ── Validate environment BEFORE creating the app ──────────────
  const config = validateEnv();

  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  // Use the structured pino logger as the application logger
  const logger = app.get(StructuredLoggerService);
  app.useLogger(logger);

  // Allow the Next.js frontend (port 3000) to call this API
  app.enableCors();

  // Enable graceful shutdown hooks
  app.enableShutdownHooks();

  await app.listen(config.PORT);

  logger.log(`🚀 NestJS API running on http://localhost:${config.PORT}`);
  logger.log(`📊 Prometheus metrics at http://localhost:${config.PORT}/metrics`);
}
bootstrap();

