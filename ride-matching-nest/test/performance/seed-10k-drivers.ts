/**
 * Seed 10,000 drivers with realistic PostGIS locations.
 *
 * Creates User + Driver records with FK integrity, sets PostGIS
 * locations in batched raw SQL for speed.
 *
 * Usage:  npx ts-node test/performance/seed-10k-drivers.ts
 */
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as pg from 'pg';
import { randomUUID } from 'crypto';

const DATABASE_URL = process.env.DATABASE_URL
    ?? 'postgresql://mobashirsifat:@localhost:5432/ride_matching?schema=public';

const pool = new pg.Pool({ connectionString: DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

// ── Configuration ───────────────────────────────────────────────────
const DHAKA_LAT = 23.8103;
const DHAKA_LNG = 90.4125;
const SPREAD_KM = 10; // drivers spread within ±10 km
const TOTAL_DRIVERS = 10_000;
const BATCH_SIZE = 500;

const VEHICLES = ['Toyota Corolla', 'Honda Civic', 'Nissan Sunny', 'Suzuki Swift', 'Hyundai Accent'];

// ── Helpers ─────────────────────────────────────────────────────────
function randomVehicle(i: number): string {
    const model = VEHICLES[i % VEHICLES.length];
    return `${model} DHT-${1000 + (i % 9000)}`;
}

function randomCoord(center: number, spreadDeg: number): number {
    return center + (Math.random() - 0.5) * spreadDeg * 2;
}

// ── Main ────────────────────────────────────────────────────────────
async function seed() {
    const degSpread = SPREAD_KM / 111.32;

    console.log(`🚀 Seeding ${TOTAL_DRIVERS.toLocaleString()} drivers around Dhaka...`);
    console.log(`   Spread: ±${SPREAD_KM} km  |  Batch size: ${BATCH_SIZE}`);
    console.log();

    const start = Date.now();

    for (let batch = 0; batch < TOTAL_DRIVERS; batch += BATCH_SIZE) {
        const batchEnd = Math.min(batch + BATCH_SIZE, TOTAL_DRIVERS);
        const batchStart = Date.now();

        // 1. Create User records via Prisma (FK integrity)
        const userPromises = [];
        for (let i = batch; i < batchEnd; i++) {
            userPromises.push(
                prisma.user.create({
                    data: {
                        name: `Driver ${i}`,
                        email: `perf-driver-${i}-${randomUUID().slice(0, 8)}@load.test`,
                        role: 'DRIVER',
                    },
                }),
            );
        }
        const users = await Promise.all(userPromises);

        // 2. Create Driver records
        const driverPromises = users.map((user, idx) =>
            prisma.driver.create({
                data: {
                    userId: user.id,
                    vehicleDetails: randomVehicle(batch + idx),
                    isAvailable: true,
                },
            }),
        );
        const drivers = await Promise.all(driverPromises);

        // 3. Set PostGIS locations via batched raw SQL
        const locPromises = drivers.map((driver, idx) => {
            const lat = randomCoord(DHAKA_LAT, degSpread);
            const lng = randomCoord(DHAKA_LNG, degSpread);
            return prisma.$executeRaw`
                UPDATE "Driver"
                SET location = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography
                WHERE id = ${driver.id}
            `;
        });
        await Promise.all(locPromises);

        const batchMs = Date.now() - batchStart;
        const total = batchEnd;
        const pct = ((total / TOTAL_DRIVERS) * 100).toFixed(0);
        process.stdout.write(`\r   [${pct.padStart(3)}%] ${total.toLocaleString()} / ${TOTAL_DRIVERS.toLocaleString()} drivers  (${batchMs}ms/batch)`);
    }

    const durationSec = ((Date.now() - start) / 1000).toFixed(1);
    console.log();
    console.log();

    // 4. Verify
    const driverCount = await prisma.driver.count();
    const availableCount = await prisma.driver.count({ where: { isAvailable: true } });
    const withLocation: any[] = await prisma.$queryRaw`
        SELECT count(*) AS cnt FROM "Driver" WHERE location IS NOT NULL
    `;

    console.log(`┌──────────────────────────────────────────────┐`);
    console.log(`│ ✅  Seed complete in ${durationSec}s                   │`);
    console.log(`│                                              │`);
    console.log(`│  Total drivers  : ${driverCount.toLocaleString().padEnd(10)}                  │`);
    console.log(`│  Available      : ${availableCount.toLocaleString().padEnd(10)}                  │`);
    console.log(`│  With location  : ${String(withLocation[0]?.cnt ?? 0).padEnd(10)}                  │`);
    console.log(`└──────────────────────────────────────────────┘`);

    await prisma.$disconnect();
    await pool.end();
}

seed().catch((e) => {
    console.error('❌ Seed failed:', e.message);
    process.exit(1);
});
