import { RidesRepository, type RideRecord } from './rides.repository';
import { MatchingService } from '../matching/matching.service';
import { RideEventsGateway } from '../../events/ride-events.gateway';
import { MetricsService } from '../../observability/metrics.service';
import { StructuredLoggerService } from '../../observability/structured-logger.service';
import { RideStatus } from '@prisma/client';
import { type RideStatusValue } from './ride-state-machine';
export interface RideRequestResult {
    rideId: string;
    status: RideStatus;
    driverId: string | null;
    distance_meters: number | null;
    idempotent: boolean;
}
export interface RideTransitionResult {
    rideId: string;
    previousStatus: RideStatus;
    currentStatus: RideStatus;
    updatedAt: Date;
}
export type RideDetails = RideRecord;
export declare class RidesService {
    private repo;
    private matchingService;
    private events;
    private metrics;
    private logger;
    constructor(repo: RidesRepository, matchingService: MatchingService, events: RideEventsGateway, metrics: MetricsService, logger: StructuredLoggerService);
    requestRide(riderId: string, lat: number, lng: number, idempotencyKey?: string): Promise<RideRequestResult>;
    transitionRide(rideId: string, toStatus: RideStatusValue): Promise<RideTransitionResult>;
    getRide(rideId: string): Promise<RideDetails>;
    getRidesByRider(riderId: string): Promise<RideDetails[]>;
    getActiveRidesByDriver(driverUserId: string): Promise<RideDetails[]>;
}
