/**
 * Concurrency Integration Test
 *
 * 500 parallel ride requests compete for 100 available drivers.
 * Asserts:
 *   - Exactly 100 requests succeed (matched)
 *   - 400 requests return null (no driver)
 *   - No driver is double-assigned
 *   - All assigned rides are unique
 *   - All 100 drivers are unavailable after matching
 *   - No rider has more than one active ride
 *
 * Requires: running test Postgres+PostGIS (bash test/setup-test-db.sh)
 */
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../src/prisma.service';
import { MatchingService } from '../src/modules/matching/matching.service';
import { MatchingRepository } from '../src/modules/matching/matching.repository';
import { MetricsService } from '../src/observability/metrics.service';
import { StructuredLoggerService } from '../src/observability/structured-logger.service';
import { ClsService } from 'nestjs-cls';
import { seedDrivers, seedRiders } from './helpers/seed-drivers';
import { cleanDatabase } from './helpers/db-cleanup';

const mockClsService = { get: jest.fn(), set: jest.fn() };

describe('Matching Concurrency (500 riders → 100 drivers)', () => {
    let prisma: PrismaService;
    let matchingService: MatchingService;
    let module: TestingModule;

    beforeAll(async () => {
        module = await Test.createTestingModule({
            providers: [
                PrismaService,
                MatchingRepository,
                MatchingService,
                MetricsService,
                StructuredLoggerService,
                { provide: ClsService, useValue: mockClsService },
            ],
        }).compile();

        prisma = module.get(PrismaService);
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
    });

    it('should match exactly 100 drivers with no double assignments', async () => {
        // ── Seed ────────────────────────────────────────────────────
        const CENTER_LAT = 23.81;
        const CENTER_LNG = 90.41;
        const DRIVER_COUNT = 100;
        const RIDER_COUNT = 500;

        console.time('seed-drivers');
        const drivers = await seedDrivers(prisma, DRIVER_COUNT, CENTER_LAT, CENTER_LNG, 2000);
        console.timeEnd('seed-drivers');

        console.time('seed-riders');
        const riders = await seedRiders(prisma, RIDER_COUNT);
        console.timeEnd('seed-riders');

        expect(drivers).toHaveLength(DRIVER_COUNT);
        expect(riders).toHaveLength(RIDER_COUNT);

        // ── Fire 500 parallel match requests ─────────────────────────
        console.time('match-500');
        const results = await Promise.allSettled(
            riders.map((rider) =>
                matchingService.matchRider(rider.id, CENTER_LAT, CENTER_LNG),
            ),
        );
        console.timeEnd('match-500');

        // ── Separate successes and nulls ────────────────────────────
        const fulfilled = results.filter(
            (r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled',
        );
        const rejected = results.filter(
            (r): r is PromiseRejectedResult => r.status === 'rejected',
        );

        // No requests should have thrown (they return null when no driver)
        expect(rejected).toHaveLength(0);

        const matched = fulfilled
            .map((r) => r.value)
            .filter((v) => v !== null);
        const unmatched = fulfilled
            .map((r) => r.value)
            .filter((v) => v === null);

        // ── Assert exactly 100 matched, 400 unmatched ────────────────
        expect(matched).toHaveLength(DRIVER_COUNT);
        expect(unmatched).toHaveLength(RIDER_COUNT - DRIVER_COUNT);

        // ── Assert no driver is double-assigned ──────────────────────
        const assignedDriverIds = matched.map((m: any) => m.driverId);
        const uniqueDriverIds = new Set(assignedDriverIds);
        expect(uniqueDriverIds.size).toBe(DRIVER_COUNT);

        // Every assigned driver ID must be one we seeded
        const seededDriverIds = new Set(drivers.map((d) => d.driverId));
        for (const dId of assignedDriverIds) {
            expect(seededDriverIds.has(dId)).toBe(true);
        }

        // ── Assert all rides are unique in the DB ───────────────────
        const allRides = await prisma.ride.findMany({
            where: { status: 'MATCHED' },
        });
        expect(allRides).toHaveLength(DRIVER_COUNT);

        const rideDriverIds = allRides.map((r) => r.driverId);
        expect(new Set(rideDriverIds).size).toBe(DRIVER_COUNT);

        // ── Assert no rider has duplicate active rides ───────────────
        const rideRiderIds = allRides.map((r) => r.riderId);
        expect(new Set(rideRiderIds).size).toBe(DRIVER_COUNT);

        // ── Assert all 100 drivers are now unavailable ───────────────
        const availableDrivers = await prisma.driver.findMany({
            where: { isAvailable: true },
        });
        expect(availableDrivers).toHaveLength(0);

        const unavailableDrivers = await prisma.driver.findMany({
            where: { isAvailable: false },
        });
        expect(unavailableDrivers).toHaveLength(DRIVER_COUNT);
    }, 120_000); // 2 min timeout for 500 requests
});
