import {
    Injectable,
    NotFoundException,
    BadRequestException,
    ConflictException,
} from '@nestjs/common';
import { RidesRepository, type RideRecord } from './rides.repository';
import { MatchingService } from '../matching/matching.service';
import { RideEventsGateway } from '../../events/ride-events.gateway';
import { MetricsService } from '../../observability/metrics.service';
import { StructuredLoggerService } from '../../observability/structured-logger.service';
import { RideStatus } from '@prisma/client';
import {
    getTransition,
    getValidNextStatuses,
    isTerminal,
    type RideStatusValue,
} from './ride-state-machine';

// ─── Types ──────────────────────────────────────────────────────────

export interface RideRequestResult {
    rideId: string;
    status: RideStatus;
    driverId: string | null;
    distance_meters: number | null;
    /** True if this response was served from an existing idempotent ride */
    idempotent: boolean;
}

export interface RideTransitionResult {
    rideId: string;
    previousStatus: RideStatus;
    currentStatus: RideStatus;
    updatedAt: Date;
}

export type RideDetails = RideRecord;

// ─── Service (business logic only) ──────────────────────────────────

@Injectable()
export class RidesService {
    constructor(
        private repo: RidesRepository,
        private matchingService: MatchingService,
        private events: RideEventsGateway,
        private metrics: MetricsService,
        private logger: StructuredLoggerService,
    ) { }

    // ── Request (idempotent) ──────────────────────────────────────────

    /**
     * Request a ride — idempotent when idempotencyKey is provided.
     */
    async requestRide(
        riderId: string,
        lat: number,
        lng: number,
        idempotencyKey?: string,
    ): Promise<RideRequestResult> {
        // ── Step 1: Idempotency check ───────────────────────────────
        if (idempotencyKey) {
            const existing = await this.repo.findByIdempotencyKey(idempotencyKey);
            if (existing) {
                this.logger.info(
                    `Idempotent hit: key=${idempotencyKey} → ride=${existing.id}`,
                    { rideId: existing.id, riderId, status: existing.status },
                );
                return {
                    rideId: existing.id,
                    status: existing.status,
                    driverId: existing.driverId,
                    distance_meters: null,
                    idempotent: true,
                };
            }
        }

        // ── Step 2: One-active-ride-per-rider guard ─────────────────
        const activeRide = await this.repo.findActiveByRider(riderId);
        if (activeRide) {
            throw new ConflictException(
                `Rider ${riderId} already has an active ride: ${activeRide.id} (status=${activeRide.status})`,
            );
        }

        // ── Step 3: Attempt match ───────────────────────────────────
        try {
            const match = await this.matchingService.matchRider(
                riderId, lat, lng, idempotencyKey,
            );

            if (match) {
                const ride = await this.repo.findMatchedRide(riderId, match.userId);

                this.logger.info(
                    `Ride matched: rider → driver (${match.distance_meters.toFixed(0)}m)`,
                    { rideId: ride?.id, riderId, driverId: match.driverId, distance_meters: match.distance_meters },
                );

                // Update active_rides gauge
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
                    status: RideStatus.MATCHED,
                    driverId: match.userId,
                    distance_meters: match.distance_meters,
                    idempotent: false,
                };
            }

            // ── Step 4: No match — create pending ride ──────────────
            const pendingRide = await this.repo.createPendingRide(riderId, idempotencyKey);
            this.logger.logWarn(
                `No driver for rider, pending ride created`,
                { rideId: pendingRide.id, riderId },
            );

            // Update active_rides gauge
            this.metrics.incActiveRides('REQUESTED');

            return {
                rideId: pendingRide.id,
                status: RideStatus.REQUESTED,
                driverId: null,
                distance_meters: null,
                idempotent: false,
            };
        } catch (error: any) {
            // Catch DB unique constraint violations (partial indexes)
            if (error?.code === 'P2002') {
                throw new ConflictException(
                    `Duplicate ride detected. Rider ${riderId} already has an active ride.`,
                );
            }
            throw error;
        }
    }

    // ── Transition ──────────────────────────────────────────────────

    async transitionRide(
        rideId: string,
        toStatus: RideStatusValue,
    ): Promise<RideTransitionResult> {
        const ride = await this.repo.findById(rideId);
        if (!ride) throw new NotFoundException(`Ride ${rideId} not found`);

        const fromStatus = ride.status as RideStatusValue;

        if (isTerminal(fromStatus)) {
            throw new BadRequestException(
                `Ride ${rideId} is in terminal state '${fromStatus}' — no further transitions`,
            );
        }

        const transition = getTransition(fromStatus, toStatus);
        if (!transition) {
            const valid = getValidNextStatuses(fromStatus);
            throw new BadRequestException(
                `Invalid: '${fromStatus}' → '${toStatus}'. Valid: [${valid.join(', ')}]`,
            );
        }

        const updated = await this.repo.transitionStatus(
            rideId,
            fromStatus as RideStatus,
            toStatus as RideStatus,
            transition.timestampField,
            ride.driverId,
        );

        if (updated === 0) {
            throw new BadRequestException(
                `Ride ${rideId} status was concurrently changed — retry`,
            );
        }

        // ── Update metrics ──────────────────────────────────────────
        this.metrics.decActiveRides(fromStatus);
        if (!isTerminal(toStatus)) {
            this.metrics.incActiveRides(toStatus);
        }

        this.logger.info(
            `Ride transition: '${fromStatus}' → '${toStatus}'`,
            { rideId, fromStatus, toStatus, driverId: ride.driverId },
        );

        this.events.emitRideStatusChanged(rideId, {
            rideId,
            previousStatus: fromStatus,
            currentStatus: toStatus,
            driverId: ride.driverId ?? undefined,
            timestamp: new Date().toISOString(),
        });

        return {
            rideId,
            previousStatus: fromStatus as RideStatus,
            currentStatus: toStatus as RideStatus,
            updatedAt: new Date(),
        };
    }

    // ── Read ────────────────────────────────────────────────────────

    async getRide(rideId: string): Promise<RideDetails> {
        const ride = await this.repo.findById(rideId);
        if (!ride) throw new NotFoundException(`Ride ${rideId} not found`);
        return ride;
    }

    async getRidesByRider(riderId: string): Promise<RideDetails[]> {
        return this.repo.findByRider(riderId);
    }

    async getActiveRidesByDriver(driverUserId: string): Promise<RideDetails[]> {
        return this.repo.findActiveByDriver(driverUserId);
    }
}
