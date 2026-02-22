/**
 * Correlation ID Middleware
 *
 * Reads or generates `x-request-id` on every HTTP request,
 * stores it in CLS (AsyncLocalStorage) for downstream services,
 * and echoes it back on the response.
 *
 * Also records http_request_duration_seconds histogram.
 */
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { ClsService } from 'nestjs-cls';
import { randomUUID } from 'crypto';
import { MetricsService } from './metrics.service';

declare module 'nestjs-cls' {
    interface ClsStore {
        requestId: string;
        injectFailure?: string;
    }
}

@Injectable()
export class CorrelationMiddleware implements NestMiddleware {
    constructor(
        private readonly cls: ClsService,
        private readonly metrics: MetricsService,
    ) { }

    use(req: Request, res: Response, next: NextFunction): void {
        const requestId =
            (req.headers['x-request-id'] as string) || randomUUID();

        const injectFailure = req.headers['x-inject-failure'] as string | undefined;

        // Echo back on response
        res.setHeader('x-request-id', requestId);

        // Store in CLS for any downstream service to access
        this.cls.runWith({ requestId, injectFailure }, () => {
            // Track HTTP request duration
            const startTime = process.hrtime.bigint();

            res.on('finish', () => {
                const durationMs =
                    Number(process.hrtime.bigint() - startTime) / 1_000_000;
                const route = req.route?.path || req.path || 'unknown';
                this.metrics.observeHttpDuration(
                    req.method,
                    route,
                    res.statusCode,
                    durationMs / 1000, // convert to seconds
                );
            });

            next();
        });
    }
}
