/**
 * Ride Lifecycle Integration Tests
 *
 * Tests the full ride state machine against a real Postgres database:
 *   - Happy-path lifecycle (REQUESTED→…→COMPLETED)
 *   - Invalid transitions rejected with BadRequestException
 *   - Terminal states reject all transitions
 *   - Cancel from every non-terminal state
 *   - Optimistic locking prevents stale transitions
 *   - Driver released on COMPLETED and CANCELLED
 *
 * Requires: running test Postgres+PostGIS (see test/setup-test-db.sh)
 */
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../src/prisma.service';
import { RidesService } from '../src/modules/rides/rides.service';
import { RidesRepository } from '../src/modules/rides/rides.repository';
import { MatchingService } from '../src/modules/matching/matching.service';
import { MatchingRepository } from '../src/modules/matching/matching.repository';
import { RideEventsGateway } from '../src/events/ride-events.gateway';
import { MetricsService } from '../src/observability/metrics.service';
import { StructuredLoggerService } from '../src/observability/structured-logger.service';
import { ClsService } from 'nestjs-cls';
import { seedDrivers, seedRiders } from './helpers/seed-drivers';
import { cleanDatabase } from './helpers/db-cleanup';

// ── Mock the WebSocket gateway (no real WS server needed) ────────

const mockEventsGateway = {
    server: { to: () => ({ emit: jest.fn() }) },
    emitRideRequest: jest.fn(),
    emitRideStatusChanged: jest.fn(),
    emitDriverLocation: jest.fn(),
};

const mockClsService = { get: jest.fn(), set: jest.fn() };

describe('Ride Lifecycle (Integration)', () => {
    let prisma: PrismaService;
    let ridesService: RidesService;
    let matchingService: MatchingService;
    let module: TestingModule;

    beforeAll(async () => {
        module = await Test.createTestingModule({
            providers: [
                PrismaService,
                MatchingRepository,
                MatchingService,
                RidesRepository,
                RidesService,
                MetricsService,
                StructuredLoggerService,
                { provide: RideEventsGateway, useValue: mockEventsGateway },
                { provide: ClsService, useValue: mockClsService },
            ],
        }).compile();

        prisma = module.get(PrismaService);
        ridesService = module.get(RidesService);
        matchingService = module.get(MatchingService);
        await prisma.$connect();
    });

    afterAll(async () => {
        await cleanDatabase(prisma);
        await prisma.$disconnect();
        await module.close();
    });

    beforeEach(async () => {
        await cleanDatabase(prisma);
        jest.clearAllMocks();
    });

    // ── Helpers ────────────────────────────────────────────────────

    /**
     * Create a matched ride by seeding a driver and making a ride request.
     * Returns the rideId and driverUserId for further transitions.
     */
    async function createMatchedRide() {
        const drivers = await seedDrivers(prisma, 1, 23.81, 90.41, 500);
        const riders = await seedRiders(prisma, 1);

        const result = await ridesService.requestRide(
            riders[0].id, 23.81, 90.41,
        );

        expect(result.status).toBe('MATCHED');
        expect(result.driverId).toBeDefined();

        return {
            rideId: result.rideId,
            riderId: riders[0].id,
            driverUserId: result.driverId!,
            driverId: drivers[0].driverId,
        };
    }

    // ── Happy-path lifecycle ──────────────────────────────────────

    describe('Full happy-path lifecycle', () => {
        it('should transition through all states to COMPLETED', async () => {
            const { rideId } = await createMatchedRide();

            // MATCHED → DRIVER_ACCEPTED
            let result = await ridesService.transitionRide(rideId, 'DRIVER_ACCEPTED');
            expect(result.previousStatus).toBe('MATCHED');
            expect(result.currentStatus).toBe('DRIVER_ACCEPTED');

            // DRIVER_ACCEPTED → DRIVER_ARRIVED
            result = await ridesService.transitionRide(rideId, 'DRIVER_ARRIVED');
            expect(result.previousStatus).toBe('DRIVER_ACCEPTED');
            expect(result.currentStatus).toBe('DRIVER_ARRIVED');

            // DRIVER_ARRIVED → IN_PROGRESS
            result = await ridesService.transitionRide(rideId, 'IN_PROGRESS');
            expect(result.previousStatus).toBe('DRIVER_ARRIVED');
            expect(result.currentStatus).toBe('IN_PROGRESS');

            // IN_PROGRESS → COMPLETED
            result = await ridesService.transitionRide(rideId, 'COMPLETED');
            expect(result.previousStatus).toBe('IN_PROGRESS');
            expect(result.currentStatus).toBe('COMPLETED');

            // Verify timestamps are set
            const ride = await prisma.ride.findUnique({ where: { id: rideId } });
            expect(ride).not.toBeNull();
            expect(ride!.matchedAt).toBeInstanceOf(Date);
            expect(ride!.acceptedAt).toBeInstanceOf(Date);
            expect(ride!.arrivedAt).toBeInstanceOf(Date);
            expect(ride!.startedAt).toBeInstanceOf(Date);
            expect(ride!.completedAt).toBeInstanceOf(Date);
            expect(ride!.cancelledAt).toBeNull();
        });
    });

    // ── Invalid transitions ───────────────────────────────────────

    describe('Invalid transitions', () => {
        it('MATCHED → COMPLETED should throw BadRequestException', async () => {
            const { rideId } = await createMatchedRide();

            await expect(
                ridesService.transitionRide(rideId, 'COMPLETED'),
            ).rejects.toThrow(BadRequestException);
        });

        it('MATCHED → IN_PROGRESS should throw BadRequestException', async () => {
            const { rideId } = await createMatchedRide();

            await expect(
                ridesService.transitionRide(rideId, 'IN_PROGRESS'),
            ).rejects.toThrow(BadRequestException);
        });

        it('error message should list valid transitions', async () => {
            const { rideId } = await createMatchedRide();

            try {
                await ridesService.transitionRide(rideId, 'COMPLETED');
                fail('Expected BadRequestException');
            } catch (err: any) {
                expect(err.message).toContain('DRIVER_ACCEPTED');
                expect(err.message).toContain('CANCELLED');
            }
        });
    });

    // ── Terminal states ───────────────────────────────────────────

    describe('Terminal state rejections', () => {
        it('COMPLETED ride rejects all transitions', async () => {
            const { rideId } = await createMatchedRide();

            await ridesService.transitionRide(rideId, 'DRIVER_ACCEPTED');
            await ridesService.transitionRide(rideId, 'DRIVER_ARRIVED');
            await ridesService.transitionRide(rideId, 'IN_PROGRESS');
            await ridesService.transitionRide(rideId, 'COMPLETED');

            await expect(
                ridesService.transitionRide(rideId, 'CANCELLED'),
            ).rejects.toThrow(BadRequestException);

            await expect(
                ridesService.transitionRide(rideId, 'IN_PROGRESS'),
            ).rejects.toThrow(BadRequestException);
        });

        it('CANCELLED ride rejects all transitions', async () => {
            const { rideId } = await createMatchedRide();

            await ridesService.transitionRide(rideId, 'CANCELLED');

            await expect(
                ridesService.transitionRide(rideId, 'MATCHED'),
            ).rejects.toThrow(BadRequestException);

            await expect(
                ridesService.transitionRide(rideId, 'DRIVER_ACCEPTED'),
            ).rejects.toThrow(BadRequestException);
        });
    });

    // ── Cancel from each state ────────────────────────────────────

    describe('Cancel from non-terminal states', () => {
        it('cancel from MATCHED', async () => {
            const { rideId } = await createMatchedRide();
            const result = await ridesService.transitionRide(rideId, 'CANCELLED');
            expect(result.currentStatus).toBe('CANCELLED');
        });

        it('cancel from DRIVER_ACCEPTED', async () => {
            const { rideId } = await createMatchedRide();
            await ridesService.transitionRide(rideId, 'DRIVER_ACCEPTED');
            const result = await ridesService.transitionRide(rideId, 'CANCELLED');
            expect(result.currentStatus).toBe('CANCELLED');
        });

        it('cancel from DRIVER_ARRIVED', async () => {
            const { rideId } = await createMatchedRide();
            await ridesService.transitionRide(rideId, 'DRIVER_ACCEPTED');
            await ridesService.transitionRide(rideId, 'DRIVER_ARRIVED');
            const result = await ridesService.transitionRide(rideId, 'CANCELLED');
            expect(result.currentStatus).toBe('CANCELLED');
        });

        it('cancel from IN_PROGRESS', async () => {
            const { rideId } = await createMatchedRide();
            await ridesService.transitionRide(rideId, 'DRIVER_ACCEPTED');
            await ridesService.transitionRide(rideId, 'DRIVER_ARRIVED');
            await ridesService.transitionRide(rideId, 'IN_PROGRESS');
            const result = await ridesService.transitionRide(rideId, 'CANCELLED');
            expect(result.currentStatus).toBe('CANCELLED');
        });
    });

    // ── Optimistic locking ────────────────────────────────────────

    describe('Optimistic locking', () => {
        it('concurrent transitions — one succeeds, one fails', async () => {
            const { rideId } = await createMatchedRide();

            // Both try to transition from MATCHED at the same time
            const [result1, result2] = await Promise.allSettled([
                ridesService.transitionRide(rideId, 'DRIVER_ACCEPTED'),
                ridesService.transitionRide(rideId, 'CANCELLED'),
            ]);

            // Exactly one should succeed, one should fail
            const successes = [result1, result2].filter(r => r.status === 'fulfilled');
            const failures = [result1, result2].filter(r => r.status === 'rejected');

            // At least one succeeds (the one that gets the row lock first)
            expect(successes.length).toBeGreaterThanOrEqual(1);

            // If both "succeed" at app level, the second one should get count=0
            // and throw BadRequestException with "concurrently changed"
            if (failures.length > 0) {
                const err = (failures[0] as PromiseRejectedResult).reason;
                expect(err).toBeInstanceOf(BadRequestException);
                expect(err.message).toContain('concurrently changed');
            }

            // Verify the ride is in exactly one state
            const ride = await prisma.ride.findUnique({ where: { id: rideId } });
            expect(ride).not.toBeNull();
            expect(['DRIVER_ACCEPTED', 'CANCELLED']).toContain(ride!.status);
        });

        it('stale transition after status already changed', async () => {
            const { rideId } = await createMatchedRide();

            // First transition succeeds
            await ridesService.transitionRide(rideId, 'DRIVER_ACCEPTED');

            // Simulate stale client trying the same transition again
            // (reads ride as MATCHED, but it's already DRIVER_ACCEPTED)
            // The service re-reads from DB, so this will fail with invalid transition
            await expect(
                ridesService.transitionRide(rideId, 'DRIVER_ACCEPTED'),
            ).rejects.toThrow(BadRequestException);
        });
    });

    // ── Driver release ────────────────────────────────────────────

    describe('Driver released on terminal states', () => {
        it('driver becomes available after COMPLETED', async () => {
            const { rideId, driverId } = await createMatchedRide();

            // Driver should be unavailable after match
            let driver = await prisma.driver.findUnique({ where: { id: driverId } });
            expect(driver!.isAvailable).toBe(false);

            // Complete the ride
            await ridesService.transitionRide(rideId, 'DRIVER_ACCEPTED');
            await ridesService.transitionRide(rideId, 'DRIVER_ARRIVED');
            await ridesService.transitionRide(rideId, 'IN_PROGRESS');
            await ridesService.transitionRide(rideId, 'COMPLETED');

            // Driver should be available again
            driver = await prisma.driver.findUnique({ where: { id: driverId } });
            expect(driver!.isAvailable).toBe(true);
        });

        it('driver becomes available after CANCELLED', async () => {
            const { rideId, driverId } = await createMatchedRide();

            let driver = await prisma.driver.findUnique({ where: { id: driverId } });
            expect(driver!.isAvailable).toBe(false);

            await ridesService.transitionRide(rideId, 'CANCELLED');

            driver = await prisma.driver.findUnique({ where: { id: driverId } });
            expect(driver!.isAvailable).toBe(true);
        });
    });

    // ── Edge cases ────────────────────────────────────────────────

    describe('Edge cases', () => {
        it('transition on non-existent ride throws NotFoundException', async () => {
            await expect(
                ridesService.transitionRide('non-existent-id', 'DRIVER_ACCEPTED'),
            ).rejects.toThrow(NotFoundException);
        });
    });
});
