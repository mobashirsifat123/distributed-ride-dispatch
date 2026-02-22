import { OnModuleInit } from '@nestjs/common';
import { Registry, Counter, Histogram, Gauge } from 'prom-client';
export declare class MetricsService implements OnModuleInit {
    readonly registry: Registry<"text/plain; version=0.0.4; charset=utf-8">;
    readonly matchAttempts: Counter;
    readonly matchLatency: Histogram;
    readonly activeRides: Gauge;
    readonly wsConnectedClients: Gauge;
    readonly httpRequestDuration: Histogram;
    constructor();
    onModuleInit(): void;
    recordMatchAttempt(success: boolean, radiusStep: number): void;
    observeMatchLatency(durationMs: number): void;
    setActiveRides(status: string, count: number): void;
    incActiveRides(status: string): void;
    decActiveRides(status: string): void;
    incWsClients(role: string): void;
    decWsClients(role: string): void;
    observeHttpDuration(method: string, route: string, statusCode: number, durationSeconds: number): void;
    getMetrics(): Promise<string>;
    getContentType(): string;
}
