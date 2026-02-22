import { PrismaService } from '../../prisma.service';
import { RideStatus } from '@prisma/client';
export interface RideRecord {
    id: string;
    idempotencyKey: string | null;
    status: RideStatus;
    riderId: string;
    driverId: string | null;
    createdAt: Date;
    matchedAt: Date | null;
    acceptedAt: Date | null;
    arrivedAt: Date | null;
    startedAt: Date | null;
    completedAt: Date | null;
    cancelledAt: Date | null;
}
export declare class RidesRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findByIdempotencyKey(key: string): Promise<RideRecord | null>;
    findActiveByRider(riderId: string): Promise<RideRecord | null>;
    findMatchedRide(riderId: string, driverUserId: string): Promise<RideRecord | null>;
    createPendingRide(riderId: string, idempotencyKey?: string): Promise<RideRecord>;
    findById(rideId: string): Promise<RideRecord | null>;
    findByRider(riderId: string): Promise<RideRecord[]>;
    findActiveByDriver(driverUserId: string): Promise<RideRecord[]>;
    transitionStatus(rideId: string, fromStatus: RideStatus, toStatus: RideStatus, timestampField: string, driverUserId: string | null): Promise<number>;
}
