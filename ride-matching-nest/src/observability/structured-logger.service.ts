/**
 * Structured Logger Service
 *
 * Wraps NestJS Logger to auto-inject `requestId` from CLS context.
 * All log lines are structured JSON objects with domain-specific fields.
 *
 * Usage:
 *   this.logger.info('Matched rider', { rideId, driverId, distance_meters });
 */
import { Injectable, LoggerService } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import * as pino from 'pino';
import { env } from '../config/env.validation';

/**
 * Pino-based structured logger.
 *
 * Provides JSON logging in production, pretty-printed in development.
 * Respects LOG_LEVEL env var.
 */
@Injectable()
export class StructuredLoggerService implements LoggerService {
    private readonly logger: pino.Logger;

    constructor(private readonly cls: ClsService) {
        const config = env();
        this.logger = pino.default({
            level: config.LOG_LEVEL,
            ...(config.NODE_ENV !== 'production'
                ? { transport: { target: 'pino-pretty', options: { colorize: true } } }
                : {}),
        });
    }

    // ── NestJS LoggerService interface ──────────────────────────────

    log(message: string, ...optionalParams: any[]): void {
        this.logger.info(this.enrichContext(optionalParams), message);
    }

    error(message: string, ...optionalParams: any[]): void {
        this.logger.error(this.enrichContext(optionalParams), message);
    }

    warn(message: string, ...optionalParams: any[]): void {
        this.logger.warn(this.enrichContext(optionalParams), message);
    }

    debug(message: string, ...optionalParams: any[]): void {
        this.logger.debug(this.enrichContext(optionalParams), message);
    }

    verbose(message: string, ...optionalParams: any[]): void {
        this.logger.trace(this.enrichContext(optionalParams), message);
    }

    fatal(message: string, ...optionalParams: any[]): void {
        this.logger.fatal(this.enrichContext(optionalParams), message);
    }

    // ── Domain-specific structured methods ──────────────────────────

    info(message: string, context?: Record<string, any>): void {
        this.logger.info({ ...this.getBaseContext(), ...context }, message);
    }

    logWarn(message: string, context?: Record<string, any>): void {
        this.logger.warn({ ...this.getBaseContext(), ...context }, message);
    }

    logError(message: string, context?: Record<string, any>): void {
        this.logger.error({ ...this.getBaseContext(), ...context }, message);
    }

    // ── Private helpers ─────────────────────────────────────────────

    private getBaseContext(): Record<string, any> {
        try {
            return { requestId: this.cls.get('requestId') || undefined };
        } catch {
            return {};
        }
    }

    private enrichContext(params: any[]): Record<string, any> {
        const base = this.getBaseContext();
        // If first param is an object, merge it; if string, use as `context`
        const extra = params[0];
        if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
            return { ...base, ...extra };
        }
        if (typeof extra === 'string') {
            return { ...base, context: extra };
        }
        return base;
    }
}
