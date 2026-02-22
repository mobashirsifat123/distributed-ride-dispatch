import * as dotenv from 'dotenv';
dotenv.config();

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
const request = require('supertest');
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma.service';
import { JwtService } from '@nestjs/jwt';

describe('Resilience and Failure Injection (e2e)', () => {
    let app: INestApplication;
    let prisma: PrismaService;
    let jwtService: JwtService;

    // Test Data
    const riderId = 'test-rider-resilience';
    const driverId = 'test-driver-resilience';
    const driverUserId = 'test-driver-user-resilience';

    let riderToken: string;
    let driverToken: string;

    beforeAll(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();
        await app.init();

        prisma = app.get<PrismaService>(PrismaService);
        jwtService = app.get<JwtService>(JwtService);

        // Generate tokens
        riderToken = jwtService.sign({ sub: riderId, role: 'RIDER' });
        driverToken = jwtService.sign({
            sub: driverUserId,
            role: 'DRIVER',
            driverId: driverId,
        });

        // ── Seed test data ──────────────────────────────────────────
        // Clean up
        await prisma.ride.deleteMany({
            where: { OR: [{ riderId }, { driverId: driverUserId }] },
        });
        await prisma.driver.deleteMany({ where: { userId: driverUserId } });
        await prisma.user.deleteMany({
            where: { id: { in: [riderId, driverUserId] } },
        });

        // Create users
        await prisma.user.createMany({
            data: [
                { id: riderId, email: 'rider.resilience@test.com', name: 'R', role: 'RIDER' },
                { id: driverUserId, email: 'driver.resilience@test.com', name: 'D', role: 'DRIVER' },
            ],
        });

        // Create driver (Available and very close to the rider's request point)
        await prisma.$executeRaw`
            INSERT INTO "Driver" (id, "userId", "isAvailable", "vehicleDetails", location)
            VALUES (
                ${driverId}, 
                ${driverUserId}, 
                true, 
                'Resilience Car', 
                ST_SetSRID(ST_MakePoint(90.41, 23.81), 4326)
            )
        `;
    });

    afterAll(async () => {
        // Clean up DB
        await prisma.ride.deleteMany({
            where: { OR: [{ riderId }, { driverId: driverUserId }] },
        });
        await prisma.$executeRaw`DELETE FROM "Driver" WHERE "userId" = ${driverUserId}`;
        await prisma.user.deleteMany({
            where: { id: { in: [riderId, driverUserId] } },
        });

        await app.close();
    });

    // ──────────────────────────────────────────────────────────────────

    describe('matching_tx_mid_drop', () => {
        it('should rollback transaction and keep driver available if DB errors after claiming', async () => {
            // 1. Verify driver is available initially
            let driver = await prisma.driver.findUnique({ where: { userId: driverUserId } });
            expect(driver.isAvailable).toBe(true);

            // 2. Request ride with failure injection header
            const response = await request(app.getHttpServer())
                .post('/rides/request')
                .set('Authorization', `Bearer ${riderToken}`)
                .set('x-inject-failure', 'matching_tx_mid_drop') // <── INJECT FAILURE
                .send({
                    riderId: riderId,
                    latitude: 23.81,
                    longitude: 90.41,
                });

            // The matching transaction throws an error causing the HTTP request to 500
            expect(response.status).toBe(500);

            // 3. MOST IMPORTANT INVARIANT: Database transaction rollback occurred.
            //    The driver's "isAvailable" flag should still be true, because the
            //    injected error happened AFTER the UPDATE but BEFORE the COMMIT.
            driver = await prisma.driver.findUnique({ where: { userId: driverUserId } });
            expect(driver!.isAvailable).toBe(true); // Should NOT be stuck unavailable

            // 4. No phantom ride should be created
            const activeRide = await prisma.ride.findFirst({
                where: { riderId, status: { notIn: ['COMPLETED', 'CANCELLED'] } }
            });
            expect(activeRide).toBeNull();
        });
    });

    describe('matching_timeout', () => {
        it('should fail cleanly if the transaction times out instantly', async () => {
            const response = await request(app.getHttpServer())
                .post('/rides/request')
                .set('Authorization', `Bearer ${riderToken}`)
                .set('x-inject-failure', 'matching_timeout') // <── INJECT FAILURE
                .send({
                    riderId: riderId,
                    latitude: 23.81,
                    longitude: 90.41,
                });

            expect(response.status).toBe(500);
            expect(response.body.message).toMatch(/Internal server error/i);

            // Driver remains available
            const driver = await prisma.driver.findUnique({ where: { userId: driverUserId } });
            expect(driver.isAvailable).toBe(true);
        });
    });

    describe('Normal matching success (control case)', () => {
        it('should successfully match the ride without injection headers', async () => {
            // 1. Request ride NO FAILURE HEADER
            const response = await request(app.getHttpServer())
                .post('/rides/request')
                .set('Authorization', `Bearer ${riderToken}`)
                .send({
                    riderId: riderId,
                    latitude: 23.81,
                    longitude: 90.41,
                });

            expect(response.status).toBe(201);
            expect(response.body.status).toBe('MATCHED');
            expect(response.body.driverId).toBe(driverUserId);

            // 2. Database state should reflect success
            const driver = await prisma.driver.findUnique({ where: { userId: driverUserId } });
            expect(driver!.isAvailable).toBe(false); // correctly set to false
        });
    });
});
