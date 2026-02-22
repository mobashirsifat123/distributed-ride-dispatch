import { MatchingRepository, type NearbyDriver, type MatchCandidate } from './matching.repository';
import { MetricsService } from '../../observability/metrics.service';
import { StructuredLoggerService } from '../../observability/structured-logger.service';
export type { NearbyDriver, MatchCandidate } from './matching.repository';
export type MatchResult = MatchCandidate;
export declare class MatchingService {
    private repo;
    private metrics;
    private logger;
    constructor(repo: MatchingRepository, metrics: MetricsService, logger: StructuredLoggerService);
    findNearestDrivers(riderLat: number, riderLng: number, radiusMeters?: number, limit?: number): Promise<NearbyDriver[]>;
    matchRider(riderId: string, riderLat: number, riderLng: number, idempotencyKey?: string): Promise<MatchResult | null>;
}
