import { PrismaClient } from '@prisma/client';
import axios from 'axios';
import { randomUUID } from 'crypto';
import * as jwt from 'jsonwebtoken';

// @ts-expect-error - overriding local TS definitions to bypass the strict validator
const prisma = new PrismaClient({
    datasources: {
        db: { url: 'postgresql://admin:password@localhost:5433/ride_cluster?schema=public' }
    }
});

const API_SERVER = 'http://localhost:8080';
const JWT_SECRET = 'test_super_secret_that_is_at_least_32_characters_long';

// ── Helpers ─────────────────────────────────────────────────────────────

function createToken(sub: string, role: string) {
    return jwt.sign({ sub, role }, JWT_SECRET);
}

// ── Main Execution ──────────────────────────────────────────────────────

async function runLoadTest() {
    console.log('--- Cluster Load Test ---');

    // 1. Data Prep
    console.log('Cleaning database...');
    await prisma.ride.deleteMany();
    await prisma.driver.deleteMany();
    await prisma.user.deleteMany();

    const NUM_DRIVERS = 200;
    const NUM_RIDERS = 1000;

    console.log(`Seeding ${NUM_RIDERS} riders and ${NUM_DRIVERS} drivers...`);

    // Create users
    const riderUsers = Array.from({ length: NUM_RIDERS }).map((_, i) => ({
        id: `rider-${i}`,
        email: `rider${i}@test.com`,
        name: `Rider ${i}`,
        role: 'RIDER' as const,
    }));

    const driverUsers = Array.from({ length: NUM_DRIVERS }).map((_, i) => ({
        id: `driver-user-${i}`,
        email: `driver${i}@test.com`,
        name: `Driver ${i}`,
        role: 'DRIVER' as const,
    }));

    await prisma.user.createMany({ data: [...riderUsers, ...driverUsers] });

    // Create Drivers
    const driverRecords = driverUsers.map((u, i) => ({
        id: `driver-${i}`,
        userId: u.id,
        vehicleDetails: `Car ${i}`,
        isAvailable: true,
    }));

    await prisma.driver.createMany({ data: driverRecords });

    // Set Locations (all clustered near the riders)
    const updates = driverRecords.map(d => prisma.$executeRaw`
    UPDATE "Driver"
    SET location = ST_SetSRID(ST_MakePoint(90.41, 23.81), 4326)::geography
    WHERE id = ${d.id}
  `);
    await Promise.all(updates);
    console.log('Database seeded successfully.');

    // 2. HTTP Bombardment
    console.log(`\nBlasting NGINX (${API_SERVER}) with ${NUM_RIDERS} concurrent requests...`);
    const startTime = Date.now();

    const requests = riderUsers.map(async (rider) => {
        const token = createToken(rider.id, 'RIDER');
        try {
            const response = await axios.post(
                `${API_SERVER}/rides/request`,
                {
                    riderId: rider.id,
                    latitude: 23.81,
                    longitude: 90.41,
                },
                {
                    headers: { Authorization: `Bearer ${token}` },
                    // Don't throw promise on 4xx/5xx responses
                    validateStatus: () => true
                }
            );
            return { status: response.status, data: response.data, riderId: rider.id };
        } catch (e: any) {
            return { status: 0, error: e.message, riderId: rider.id };
        }
    });

    const responses = await Promise.all(requests);
    const duration = Date.now() - startTime;
    console.log(`\nFinished in ${duration}ms.\n`);

    // 3. Tally HTTP Results
    const statusCounts = responses.reduce((acc, curr) => {
        acc[curr.status] = (acc[curr.status] || 0) + 1;
        return acc;
    }, {} as Record<number, number>);

    const dbDeadlocks = responses.filter(r => r.status === 500 && r.data?.message?.includes('P2034'));
    const constraintErrors = responses.filter(r => r.status === 409);

    console.log('--- HTTP Results Summary ---');
    console.log('Status breakdown:', statusCounts);
    if (dbDeadlocks.length > 0) {
        console.error(`🚨 DETECTED ${dbDeadlocks.length} DEADLOCKS (HTTP 500 w/ P2034)`);
    } else {
        console.log('✅ No DB deadlocks detected on the API level.');
    }

    if (constraintErrors.length > 0) {
        console.log(`ℹ️ Caught ${constraintErrors.length} DB Constraint Rejections (HTTP 409).`);
    }

    await prisma.$disconnect();
}

runLoadTest().catch(console.error);
