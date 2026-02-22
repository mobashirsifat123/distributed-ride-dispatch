import { NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { ClsService } from 'nestjs-cls';
import { MetricsService } from './metrics.service';
declare module 'nestjs-cls' {
    interface ClsStore {
        requestId: string;
        injectFailure?: string;
    }
}
export declare class CorrelationMiddleware implements NestMiddleware {
    private readonly cls;
    private readonly metrics;
    constructor(cls: ClsService, metrics: MetricsService);
    use(req: Request, res: Response, next: NextFunction): void;
}
