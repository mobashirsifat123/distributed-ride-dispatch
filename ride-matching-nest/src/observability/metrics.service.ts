/**
 * Prometheus Metrics Service
 *
 * Centralized metric definitions for the ride-matching engine.
 * Inject this service wherever you need to record metrics.
 *
 * Metrics exposed:
 *   match_attempts_total      — counter  (result, radius_step)
 *   match_latency_ms          — histogram
 *   active_rides              — gauge    (status)
 *   ws_connected_clients      — gauge    (role)
 *   http_request_duration_seconds — histogram (method, route, status_code)
 */
import { Injectable, OnModuleInit } from '@nestjs/common';
import {
    Registry,
    Counter,
    Histogram,
    Gauge,
    collectDefaultMetrics,
} from 'prom-client';

@Injectable()
export class MetricsService implements OnModuleInit {
    readonly registry = new Registry();

    // ── Match metrics ───────────────────────────────────────────────

    readonly matchAttempts: Counter;
    readonly matchLatency: Histogram;

    // ── Ride metrics ────────────────────────────────────────────────

    readonly activeRides: Gauge;

    // ── WebSocket metrics ───────────────────────────────────────────

    readonly wsConnectedClients: Gauge;

    // ── HTTP metrics ────────────────────────────────────────────────

    readonly httpRequestDuration: Histogram;

    constructor() {
        this.matchAttempts = new Counter({
            name: 'match_attempts_total',
            help: 'Total number of match attempts',
            labelNames: ['result', 'radius_step'] as const,
            registers: [this.registry],
        });

        this.matchLatency = new Histogram({
            name: 'match_latency_ms',
            help: 'Latency of match operations in milliseconds',
            buckets: [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000],
            registers: [this.registry],
        });

        this.activeRides = new Gauge({
            name: 'active_rides',
            help: 'Number of currently active rides by status',
            labelNames: ['status'] as const,
            registers: [this.registry],
        });

        this.wsConnectedClients = new Gauge({
            name: 'ws_connected_clients',
            help: 'Number of connected WebSocket clients by role',
            labelNames: ['role'] as const,
            registers: [this.registry],
        });

        this.httpRequestDuration = new Histogram({
            name: 'http_request_duration_seconds',
            help: 'HTTP request duration in seconds',
            labelNames: ['method', 'route', 'status_code'] as const,
            buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
            registers: [this.registry],
        });
    }

    onModuleInit(): void {
        // Collect default Node.js metrics (event loop lag, memory, GC, etc.)
        collectDefaultMetrics({ register: this.registry });
    }

    // ── Convenience methods ─────────────────────────────────────────

    recordMatchAttempt(success: boolean, radiusStep: number): void {
        this.matchAttempts.inc({
            result: success ? 'success' : 'fail',
            radius_step: String(radiusStep),
        });
    }

    observeMatchLatency(durationMs: number): void {
        this.matchLatency.observe(durationMs);
    }

    setActiveRides(status: string, count: number): void {
        this.activeRides.set({ status }, count);
    }

    incActiveRides(status: string): void {
        this.activeRides.inc({ status });
    }

    decActiveRides(status: string): void {
        this.activeRides.dec({ status });
    }

    incWsClients(role: string): void {
        this.wsConnectedClients.inc({ role });
    }

    decWsClients(role: string): void {
        this.wsConnectedClients.dec({ role });
    }

    observeHttpDuration(
        method: string,
        route: string,
        statusCode: number,
        durationSeconds: number,
    ): void {
        this.httpRequestDuration.observe(
            { method, route, status_code: String(statusCode) },
            durationSeconds,
        );
    }

    /**
     * Returns the Prometheus text exposition format for scraping.
     */
    async getMetrics(): Promise<string> {
        return this.registry.metrics();
    }

    getContentType(): string {
        return this.registry.contentType;
    }
}
