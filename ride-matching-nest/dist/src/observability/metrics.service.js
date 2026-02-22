"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetricsService = void 0;
const common_1 = require("@nestjs/common");
const prom_client_1 = require("prom-client");
let MetricsService = class MetricsService {
    registry = new prom_client_1.Registry();
    matchAttempts;
    matchLatency;
    activeRides;
    wsConnectedClients;
    httpRequestDuration;
    constructor() {
        this.matchAttempts = new prom_client_1.Counter({
            name: 'match_attempts_total',
            help: 'Total number of match attempts',
            labelNames: ['result', 'radius_step'],
            registers: [this.registry],
        });
        this.matchLatency = new prom_client_1.Histogram({
            name: 'match_latency_ms',
            help: 'Latency of match operations in milliseconds',
            buckets: [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000],
            registers: [this.registry],
        });
        this.activeRides = new prom_client_1.Gauge({
            name: 'active_rides',
            help: 'Number of currently active rides by status',
            labelNames: ['status'],
            registers: [this.registry],
        });
        this.wsConnectedClients = new prom_client_1.Gauge({
            name: 'ws_connected_clients',
            help: 'Number of connected WebSocket clients by role',
            labelNames: ['role'],
            registers: [this.registry],
        });
        this.httpRequestDuration = new prom_client_1.Histogram({
            name: 'http_request_duration_seconds',
            help: 'HTTP request duration in seconds',
            labelNames: ['method', 'route', 'status_code'],
            buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
            registers: [this.registry],
        });
    }
    onModuleInit() {
        (0, prom_client_1.collectDefaultMetrics)({ register: this.registry });
    }
    recordMatchAttempt(success, radiusStep) {
        this.matchAttempts.inc({
            result: success ? 'success' : 'fail',
            radius_step: String(radiusStep),
        });
    }
    observeMatchLatency(durationMs) {
        this.matchLatency.observe(durationMs);
    }
    setActiveRides(status, count) {
        this.activeRides.set({ status }, count);
    }
    incActiveRides(status) {
        this.activeRides.inc({ status });
    }
    decActiveRides(status) {
        this.activeRides.dec({ status });
    }
    incWsClients(role) {
        this.wsConnectedClients.inc({ role });
    }
    decWsClients(role) {
        this.wsConnectedClients.dec({ role });
    }
    observeHttpDuration(method, route, statusCode, durationSeconds) {
        this.httpRequestDuration.observe({ method, route, status_code: String(statusCode) }, durationSeconds);
    }
    async getMetrics() {
        return this.registry.metrics();
    }
    getContentType() {
        return this.registry.contentType;
    }
};
exports.MetricsService = MetricsService;
exports.MetricsService = MetricsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [])
], MetricsService);
//# sourceMappingURL=metrics.service.js.map