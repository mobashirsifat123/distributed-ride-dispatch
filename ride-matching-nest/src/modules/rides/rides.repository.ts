import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { RideStatus } from '@prisma/client';

// ─── Types ──────────────────────────────────────────────────────────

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

// ─── Repository ─────────────────────────────────────────────────────

@Injectable()
export class RidesRepository {
    constructor(private prisma: PrismaService) { }

    /**
     * Look up an existing ride by idempotency key.
     * Returns it if found — the caller should return this instead of creating a new ride.
     */
    async findByIdempotencyKey(key: string): Promise<RideRecord | null> {
        const ride = await this.prisma.ride.findUnique({
            where: { idempotencyKey: key },
        });
        return ride as RideRecord | null;
    }

    /**
     * Check if the rider already has an active (non-terminal) ride.
     */
    async findActiveByRider(riderId: string): Promise<RideRecord | null> {
        const ride = await this.prisma.ride.findFirst({
            where: {
                riderId,
                status: { notIn: [RideStatus.COMPLETED, RideStatus.CANCELLED] },
            },
        });
        return ride as RideRecord | null;
    }

    /**
     * Find the most recently matched ride for a rider + driver pair.
     */
    async findMatchedRide(riderId: string, driverUserId: string): Promise<RideRecord | null> {
        const ride = await this.prisma.ride.findFirst({
            where: {
                riderId,
                driverId: driverUserId,
                status: RideStatus.MATCHED,
            },
            orderBy: { createdAt: 'desc' },
        });
        return ride as RideRecord | null;
    }

    /**
     * Create a pending (REQUESTED) ride with idempotency key.
     */
    async createPendingRide(riderId: string, idempotencyKey?: string): Promise<RideRecord> {
        const ride = await this.prisma.ride.create({
            data: {
                riderId,
                status: RideStatus.REQUESTED,
                idempotencyKey: idempotencyKey ?? null,
            },
        });
        return ride as RideRecord;
    }

    /**
     * Find a ride by ID.
     */
    async findById(rideId: string): Promise<RideRecord | null> {
        const ride = await this.prisma.ride.findUnique({ where: { id: rideId } });
        return ride as RideRecord | null;
    }

    /**
     * Find rides by rider ID.
     */
    async findByRider(riderId: string): Promise<RideRecord[]> {
        const rides = await this.prisma.ride.findMany({
            where: { riderId },
            orderBy: { createdAt: 'desc' },
        });
        return rides as RideRecord[];
    }

    /**
     * Find active rides for a driver.
     */
    async findActiveByDriver(driverUserId: string): Promise<RideRecord[]> {
        const rides = await this.prisma.ride.findMany({
            where: {
                driverId: driverUserId,
                status: { notIn: [RideStatus.COMPLETED, RideStatus.CANCELLED] },
            },
            orderBy: { createdAt: 'desc' },
        });
        return rides as RideRecord[];
    }

    /**
     * Atomically transition a ride's status with optimistic locking.
     * Returns the number of rides updated (0 = concurrent conflict).
     */
    async transitionStatus(
        rideId: string,
        fromStatus: RideStatus,
        toStatus: RideStatus,
        timestampField: string,
        driverUserId: string | null,
    ): Promise<number> {
        return this.prisma.$transaction(async (tx) => {
            const result = await tx.ride.updateMany({
                where: { id: rideId, status: fromStatus },
                data: {
                    status: toStatus,
                    [timestampField]: new Date(),
                },
            });

            // Release driver on terminal states
            if (
                (toStatus === RideStatus.COMPLETED || toStatus === RideStatus.CANCELLED) &&
                driverUserId
            ) {
                await tx.driver.updateMany({
                    where: { userId: driverUserId, isAvailable: false },
                    data: { isAvailable: true },
                });
            }

            return result.count;
        });
    }
}
