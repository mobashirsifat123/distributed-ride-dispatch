/**
 * Observability Module
 *
 * Global module that provides:
 *   - Request correlation via AsyncLocalStorage (ClsModule)
 *   - Structured JSON logging (StructuredLoggerService)
 *   - Prometheus metrics (MetricsService + /metrics endpoint)
 *   - Correlation middleware on all routes
 */
import { Global, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ClsModule } from 'nestjs-cls';
import { CorrelationMiddleware } from './correlation.middleware';
import { StructuredLoggerService } from './structured-logger.service';
import { MetricsService } from './metrics.service';
import { MetricsController } from './metrics.controller';

@Global()
@Module({
    imports: [
        ClsModule.forRoot({
            global: true,
            middleware: {
                // Automatically mount CLS middleware so the store is
                // available in every request
                mount: true,
            },
        }),
    ],
    controllers: [MetricsController],
    providers: [StructuredLoggerService, MetricsService],
    exports: [StructuredLoggerService, MetricsService],
})
export class ObservabilityModule implements NestModule {
    configure(consumer: MiddlewareConsumer): void {
        consumer.apply(CorrelationMiddleware).forRoutes('*');
    }
}
