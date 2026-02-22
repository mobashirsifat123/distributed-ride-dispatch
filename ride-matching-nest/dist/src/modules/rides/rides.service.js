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
exports.RidesService = void 0;
const common_1 = require("@nestjs/common");
const rides_repository_1 = require("./rides.repository");
const matching_service_1 = require("../matching/matching.service");
const ride_events_gateway_1 = require("../../events/ride-events.gateway");
const metrics_service_1 = require("../../observability/metrics.service");
const structured_logger_service_1 = require("../../observability/structured-logger.service");
const client_1 = require("@prisma/client");
const ride_state_machine_1 = require("./ride-state-machine");
let RidesService = class RidesService {
    repo;
    matchingService;
    events;
    metrics;
    logger;
    constructor(repo, matchingService, events, metrics, logger) {
        this.repo = repo;
        this.matchingService = matchingService;
        this.events = events;
        this.metrics = metrics;
        this.logger = logger;
    }
    async requestRide(riderId, lat, lng, idempotencyKey) {
        if (idempotencyKey) {
            const existing = await this.repo.findByIdempotencyKey(idempotencyKey);
            if (existing) {
                this.logger.info(`Idempotent hit: key=${idempotencyKey} → ride=${existing.id}`, { rideId: existing.id, riderId, status: existing.status });
                return {
                    rideId: existing.id,
                    status: existing.status,
                    driverId: existing.driverId,
                    distance_meters: null,
                    idempotent: true,
                };
            }
        }
        const activeRide = await this.repo.findActiveByRider(riderId);
        if (activeRide) {
            throw new common_1.ConflictException(`Rider ${riderId} already has an active ride: ${activeRide.id} (status=${activeRide.status})`);
        }
        try {
            const match = await this.matchingService.matchRider(riderId, lat, lng, idempotencyKey);
            if (match) {
                const ride = await this.repo.findMatchedRide(riderId, match.userId);
                this.logger.info(`Ride matched: rider → driver (${match.distance_meters.toFixed(0)}m)`, { rideId: ride?.id, riderId, driverId: match.driverId, distance_meters: match.distance_meters });
                this.metrics.incActiveRides('MATCHED');
                this.events.emitRideRequest(match.userId, {
                    rideId: ride?.id ?? '',
                    riderId,
                    latitude: lat,
                    longitude: lng,
                    distance_meters: match.distance_meters,
                    timestamp: new Date().toISOString(),
                });
                return {
                    rideId: ride?.id ?? '',
                    status: client_1.RideStatus.MATCHED,
                    driverId: match.userId,
                    distance_meters: match.distance_meters,
                    idempotent: false,
                };
            }
            const pendingRide = await this.repo.createPendingRide(riderId, idempotencyKey);
            this.logger.logWarn(`No driver for rider, pending ride created`, { rideId: pendingRide.id, riderId });
            this.metrics.incActiveRides('REQUESTED');
            return {
                rideId: pendingRide.id,
                status: client_1.RideStatus.REQUESTED,
                driverId: null,
                distance_meters: null,
                idempotent: false,
            };
        }
        catch (error) {
            if (error?.code === 'P2002') {
                throw new common_1.ConflictException(`Duplicate ride detected. Rider ${riderId} already has an active ride.`);
            }
            throw error;
        }
    }
    async transitionRide(rideId, toStatus) {
        const ride = await this.repo.findById(rideId);
        if (!ride)
            throw new common_1.NotFoundException(`Ride ${rideId} not found`);
        const fromStatus = ride.status;
        if ((0, ride_state_machine_1.isTerminal)(fromStatus)) {
            throw new common_1.BadRequestException(`Ride ${rideId} is in terminal state '${fromStatus}' — no further transitions`);
        }
        const transition = (0, ride_state_machine_1.getTransition)(fromStatus, toStatus);
        if (!transition) {
            const valid = (0, ride_state_machine_1.getValidNextStatuses)(fromStatus);
            throw new common_1.BadRequestException(`Invalid: '${fromStatus}' → '${toStatus}'. Valid: [${valid.join(', ')}]`);
        }
        const updated = await this.repo.transitionStatus(rideId, fromStatus, toStatus, transition.timestampField, ride.driverId);
        if (updated === 0) {
            throw new common_1.BadRequestException(`Ride ${rideId} status was concurrently changed — retry`);
        }
        this.metrics.decActiveRides(fromStatus);
        if (!(0, ride_state_machine_1.isTerminal)(toStatus)) {
            this.metrics.incActiveRides(toStatus);
        }
        this.logger.info(`Ride transition: '${fromStatus}' → '${toStatus}'`, { rideId, fromStatus, toStatus, driverId: ride.driverId });
        this.events.emitRideStatusChanged(rideId, {
            rideId,
            previousStatus: fromStatus,
            currentStatus: toStatus,
            driverId: ride.driverId ?? undefined,
            timestamp: new Date().toISOString(),
        });
        return {
            rideId,
            previousStatus: fromStatus,
            currentStatus: toStatus,
            updatedAt: new Date(),
        };
    }
    async getRide(rideId) {
        const ride = await this.repo.findById(rideId);
        if (!ride)
            throw new common_1.NotFoundException(`Ride ${rideId} not found`);
        return ride;
    }
    async getRidesByRider(riderId) {
        return this.repo.findByRider(riderId);
    }
    async getActiveRidesByDriver(driverUserId) {
        return this.repo.findActiveByDriver(driverUserId);
    }
};
exports.RidesService = RidesService;
exports.RidesService = RidesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [rides_repository_1.RidesRepository,
        matching_service_1.MatchingService,
        ride_events_gateway_1.RideEventsGateway,
        metrics_service_1.MetricsService,
        structured_logger_service_1.StructuredLoggerService])
], RidesService);
//# sourceMappingURL=rides.service.js.map