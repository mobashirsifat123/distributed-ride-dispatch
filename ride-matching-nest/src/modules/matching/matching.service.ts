import { Injectable } from '@nestjs/common';
import { MatchingRepository, type NearbyDriver, type MatchCandidate } from './matching.repository';
import { MetricsService } from '../../observability/metrics.service';
import { StructuredLoggerService } from '../../observability/structured-logger.service';

// ─── Types (re-exported) ────────────────────────────────────────────

export type { NearbyDriver, MatchCandidate } from './matching.repository';

export type MatchResult = MatchCandidate;

// ─── Configuration ──────────────────────────────────────────────────

const MATCH_CONFIG = {
    initialRadiusMeters: 3_000,
    maxRadiusMeters: 15_000,
    radiusStepMeters: 3_000,
    maxRetries: 5,
    defaultBrowseLimit: 5,
    txTimeoutMs: 10_000,
};

// ─── Service (business logic only) ──────────────────────────────────

@Injectable()
export class MatchingService {
    constructor(
        private repo: MatchingRepository,
        private metrics: MetricsService,
        private logger: StructuredLoggerService,
    ) { }

    /**
     * Browse nearby drivers — read-only, no locks.
     */
    async findNearestDrivers(
        riderLat: number,
        riderLng: number,
        radiusMeters: number = MATCH_CONFIG.initialRadiusMeters,
        limit: number = MATCH_CONFIG.defaultBrowseLimit,
    ): Promise<NearbyDriver[]> {
        return this.repo.findNearbyDrivers(riderLat, riderLng, radiusMeters, limit);
    }

    /**
     * Atomically match a rider to the nearest available driver.
     * Records Prometheus metrics for match attempts and latency.
     */
    async matchRider(
        riderId: string,
        riderLat: number,
        riderLng: number,
        idempotencyKey?: string,
    ): Promise<MatchResult | null> {
        const startTime = Date.now();

        const result = await this.repo.matchAndClaim(
            riderId,
            riderLat,
            riderLng,
            MATCH_CONFIG.initialRadiusMeters,
            MATCH_CONFIG.txTimeoutMs,
            MATCH_CONFIG.maxRetries,
            MATCH_CONFIG.radiusStepMeters,
            MATCH_CONFIG.maxRadiusMeters,
            idempotencyKey,
        );

        const durationMs = Date.now() - startTime;

        // ── Record metrics ──────────────────────────────────────────
        this.metrics.observeMatchLatency(durationMs);

        if (result) {
            // Estimate which radius step succeeded based on distance
            const radiusStep = Math.min(
                Math.ceil(result.distance_meters / MATCH_CONFIG.radiusStepMeters),
                MATCH_CONFIG.maxRetries,
            );
            this.metrics.recordMatchAttempt(true, radiusStep);

            this.logger.info(
                `Matched rider → driver (${result.distance_meters.toFixed(0)}m, ${durationMs}ms)`,
                { riderId, driverId: result.driverId, distance_meters: result.distance_meters, durationMs },
            );
        } else {
            this.metrics.recordMatchAttempt(false, MATCH_CONFIG.maxRetries);
            this.logger.logWarn(
                `No driver found after ${MATCH_CONFIG.maxRetries} attempts (${durationMs}ms)`,
                { riderId, durationMs },
            );
        }

        return result;
    }
}
