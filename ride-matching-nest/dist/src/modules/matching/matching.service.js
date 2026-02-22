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
exports.MatchingService = void 0;
const common_1 = require("@nestjs/common");
const matching_repository_1 = require("./matching.repository");
const metrics_service_1 = require("../../observability/metrics.service");
const structured_logger_service_1 = require("../../observability/structured-logger.service");
const MATCH_CONFIG = {
    initialRadiusMeters: 3_000,
    maxRadiusMeters: 15_000,
    radiusStepMeters: 3_000,
    maxRetries: 5,
    defaultBrowseLimit: 5,
    txTimeoutMs: 10_000,
};
let MatchingService = class MatchingService {
    repo;
    metrics;
    logger;
    constructor(repo, metrics, logger) {
        this.repo = repo;
        this.metrics = metrics;
        this.logger = logger;
    }
    async findNearestDrivers(riderLat, riderLng, radiusMeters = MATCH_CONFIG.initialRadiusMeters, limit = MATCH_CONFIG.defaultBrowseLimit) {
        return this.repo.findNearbyDrivers(riderLat, riderLng, radiusMeters, limit);
    }
    async matchRider(riderId, riderLat, riderLng, idempotencyKey) {
        const startTime = Date.now();
        const result = await this.repo.matchAndClaim(riderId, riderLat, riderLng, MATCH_CONFIG.initialRadiusMeters, MATCH_CONFIG.txTimeoutMs, MATCH_CONFIG.maxRetries, MATCH_CONFIG.radiusStepMeters, MATCH_CONFIG.maxRadiusMeters, idempotencyKey);
        const durationMs = Date.now() - startTime;
        this.metrics.observeMatchLatency(durationMs);
        if (result) {
            const radiusStep = Math.min(Math.ceil(result.distance_meters / MATCH_CONFIG.radiusStepMeters), MATCH_CONFIG.maxRetries);
            this.metrics.recordMatchAttempt(true, radiusStep);
            this.logger.info(`Matched rider → driver (${result.distance_meters.toFixed(0)}m, ${durationMs}ms)`, { riderId, driverId: result.driverId, distance_meters: result.distance_meters, durationMs });
        }
        else {
            this.metrics.recordMatchAttempt(false, MATCH_CONFIG.maxRetries);
            this.logger.logWarn(`No driver found after ${MATCH_CONFIG.maxRetries} attempts (${durationMs}ms)`, { riderId, durationMs });
        }
        return result;
    }
};
exports.MatchingService = MatchingService;
exports.MatchingService = MatchingService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [matching_repository_1.MatchingRepository,
        metrics_service_1.MetricsService,
        structured_logger_service_1.StructuredLoggerService])
], MatchingService);
//# sourceMappingURL=matching.service.js.map