import { Test, TestingModule } from '@nestjs/testing';
import { RidesService } from './rides.service';
import { RidesRepository } from './rides.repository';
import { MatchingService } from '../matching/matching.service';
import { RideEventsGateway } from '../../events/ride-events.gateway';
import { MetricsService } from '../../observability/metrics.service';
import { StructuredLoggerService } from '../../observability/structured-logger.service';
import { RideStatus } from '@prisma/client';
import { ConflictException } from '@nestjs/common';

// ─── Mocks ──────────────────────────────────────────────────────────

const mockRepo = () => ({
    findByIdempotencyKey: jest.fn(),
    findActiveByRider: jest.fn(),
    findMatchedRide: jest.fn(),
    createPendingRide: jest.fn(),
    findById: jest.fn(),
    findByRider: jest.fn(),
    findActiveByDriver: jest.fn(),
    transitionStatus: jest.fn(),
});

const mockMatchingService = () => ({
    matchRider: jest.fn(),
    findNearestDrivers: jest.fn(),
});

const mockEvents = () => ({
    emitRideRequest: jest.fn(),
    emitRideStatusChanged: jest.fn(),
    emitDriverLocation: jest.fn(),
});

const mockMetrics = () => ({
    incActiveRides: jest.fn(),
    decActiveRides: jest.fn(),
    recordMatchAttempt: jest.fn(),
    observeMatchLatency: jest.fn(),
});

const mockLogger = () => ({
    log: jest.fn(),
    info: jest.fn(),
    logWarn: jest.fn(),
    logError: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
    verbose: jest.fn(),
    fatal: jest.fn(),
});

// ─── Test Suite ─────────────────────────────────────────────────────

describe('RidesService — Idempotency', () => {
    let service: RidesService;
    let repo: ReturnType<typeof mockRepo>;
    let matching: ReturnType<typeof mockMatchingService>;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                RidesService,
                { provide: RidesRepository, useFactory: mockRepo },
                { provide: MatchingService, useFactory: mockMatchingService },
                { provide: RideEventsGateway, useFactory: mockEvents },
                { provide: MetricsService, useFactory: mockMetrics },
                { provide: StructuredLoggerService, useFactory: mockLogger },
            ],
        }).compile();

        service = module.get(RidesService);
        repo = module.get(RidesRepository);
        matching = module.get(MatchingService);
    });

    // ──────────────────────────────────────────────────────────────────

    describe('Idempotency key deduplication', () => {
        it('should return existing ride when same idempotencyKey is used', async () => {
            const existingRide = {
                id: 'ride-123',
                idempotencyKey: 'key-abc',
                status: RideStatus.MATCHED,
                riderId: 'rider-1',
                driverId: 'driver-1',
                createdAt: new Date(),
                matchedAt: new Date(),
                acceptedAt: null,
                arrivedAt: null,
                startedAt: null,
                completedAt: null,
                cancelledAt: null,
            };

            repo.findByIdempotencyKey.mockResolvedValue(existingRide);

            const result = await service.requestRide('rider-1', 23.81, 90.41, 'key-abc');

            expect(result.rideId).toBe('ride-123');
            expect(result.idempotent).toBe(true);
            expect(result.status).toBe(RideStatus.MATCHED);
            // matchRider should NOT have been called
            expect(matching.matchRider).not.toHaveBeenCalled();
            // No new ride should have been created
            expect(repo.createPendingRide).not.toHaveBeenCalled();
        });

        it('should proceed normally when idempotencyKey is new', async () => {
            repo.findByIdempotencyKey.mockResolvedValue(null);
            repo.findActiveByRider.mockResolvedValue(null);
            matching.matchRider.mockResolvedValue(null);
            repo.createPendingRide.mockResolvedValue({
                id: 'ride-new',
                idempotencyKey: 'key-new',
                status: RideStatus.REQUESTED,
                riderId: 'rider-1',
                driverId: null,
                createdAt: new Date(),
                matchedAt: null,
                acceptedAt: null,
                arrivedAt: null,
                startedAt: null,
                completedAt: null,
                cancelledAt: null,
            });

            const result = await service.requestRide('rider-1', 23.81, 90.41, 'key-new');

            expect(result.rideId).toBe('ride-new');
            expect(result.idempotent).toBe(false);
            expect(result.status).toBe(RideStatus.REQUESTED);
            expect(matching.matchRider).toHaveBeenCalledWith('rider-1', 23.81, 90.41, 'key-new');
        });
    });

    // ──────────────────────────────────────────────────────────────────

    describe('One active ride per rider', () => {
        it('should throw ConflictException if rider already has an active ride', async () => {
            repo.findByIdempotencyKey.mockResolvedValue(null);
            repo.findActiveByRider.mockResolvedValue({
                id: 'ride-existing',
                status: RideStatus.MATCHED,
                riderId: 'rider-1',
                driverId: 'driver-1',
            });

            await expect(
                service.requestRide('rider-1', 23.81, 90.41, 'key-xyz'),
            ).rejects.toThrow(ConflictException);

            expect(matching.matchRider).not.toHaveBeenCalled();
        });

        it('should allow request if rider has no active ride', async () => {
            repo.findByIdempotencyKey.mockResolvedValue(null);
            repo.findActiveByRider.mockResolvedValue(null); // no active ride
            matching.matchRider.mockResolvedValue(null);
            repo.createPendingRide.mockResolvedValue({
                id: 'ride-ok',
                idempotencyKey: null,
                status: RideStatus.REQUESTED,
                riderId: 'rider-1',
                driverId: null,
                createdAt: new Date(),
                matchedAt: null,
                acceptedAt: null,
                arrivedAt: null,
                startedAt: null,
                completedAt: null,
                cancelledAt: null,
            });

            const result = await service.requestRide('rider-1', 23.81, 90.41);
            expect(result.rideId).toBe('ride-ok');
        });
    });

    // ──────────────────────────────────────────────────────────────────

    describe('DB constraint safety net', () => {
        it('should convert Prisma P2002 unique constraint error to ConflictException', async () => {
            repo.findByIdempotencyKey.mockResolvedValue(null);
            repo.findActiveByRider.mockResolvedValue(null);

            // Simulate DB rejecting due to partial unique index
            const prismaError = new Error('Unique constraint failed');
            (prismaError as any).code = 'P2002';
            matching.matchRider.mockRejectedValue(prismaError);

            await expect(
                service.requestRide('rider-1', 23.81, 90.41, 'key-dup'),
            ).rejects.toThrow(ConflictException);
        });

        it('should re-throw non-P2002 errors as-is', async () => {
            repo.findByIdempotencyKey.mockResolvedValue(null);
            repo.findActiveByRider.mockResolvedValue(null);

            const genericError = new Error('Connection lost');
            matching.matchRider.mockRejectedValue(genericError);

            await expect(
                service.requestRide('rider-1', 23.81, 90.41),
            ).rejects.toThrow('Connection lost');
        });
    });

    // ──────────────────────────────────────────────────────────────────

    describe('No idempotencyKey — default behavior', () => {
        it('should skip idempotency check when key is not provided', async () => {
            repo.findActiveByRider.mockResolvedValue(null);
            matching.matchRider.mockResolvedValue(null);
            repo.createPendingRide.mockResolvedValue({
                id: 'ride-no-key',
                idempotencyKey: null,
                status: RideStatus.REQUESTED,
                riderId: 'rider-1',
                driverId: null,
                createdAt: new Date(),
                matchedAt: null,
                acceptedAt: null,
                arrivedAt: null,
                startedAt: null,
                completedAt: null,
                cancelledAt: null,
            });

            const result = await service.requestRide('rider-1', 23.81, 90.41);

            // findByIdempotencyKey should NOT have been called
            expect(repo.findByIdempotencyKey).not.toHaveBeenCalled();
            expect(result.idempotent).toBe(false);
        });
    });
});
