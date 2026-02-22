"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const core_1 = require("@nestjs/core");
const app_module_1 = require("../src/app.module");
const prisma_service_1 = require("../src/prisma.service");
const seed_drivers_1 = require("../test/helpers/seed-drivers");
const db_cleanup_1 = require("../test/helpers/db-cleanup");
async function bootstrap() {
    console.log('--- Starting PostGIS Benchmarks ---');
    const app = await core_1.NestFactory.createApplicationContext(app_module_1.AppModule);
    const prisma = app.get(prisma_service_1.PrismaService);
    const riderLat = 23.81;
    const riderLng = 90.41;
    const radiusMeters = 3000;
    const runBenchmark = async (driverCount) => {
        console.log(`\n========================================`);
        console.log(`[ BENCHMARK: ${driverCount} Drivers ]`);
        console.log(`========================================`);
        console.log('1. Cleaning database...');
        await (0, db_cleanup_1.cleanDatabase)(prisma);
        console.log(`2. Seeding ${driverCount} drivers (this may take a bit)...`);
        const startTime = Date.now();
        await (0, seed_drivers_1.seedDrivers)(prisma, driverCount, riderLat, riderLng, 5000);
        console.log(`   Seeded in ${Date.now() - startTime}ms`);
        console.log('3. Running EXPLAIN ANALYZE for the matching query...');
        const result = await prisma.$queryRawUnsafe(`
            EXPLAIN ANALYZE
            SELECT
              d.id        AS "driverId",
              d."userId"  AS "userId",
              d."vehicleDetails",
              ST_Distance(
                d.location,
                ST_SetSRID(ST_MakePoint(${riderLng}, ${riderLat}), 4326)::geography
              ) AS distance_meters
            FROM "Driver" d
            WHERE d."isAvailable" = true
              AND d.location IS NOT NULL
              AND ST_DWithin(
                    d.location,
                    ST_SetSRID(ST_MakePoint(${riderLng}, ${riderLat}), 4326)::geography,
                    ${radiusMeters}
                  )
            ORDER BY d.location <-> ST_SetSRID(ST_MakePoint(${riderLng}, ${riderLat}), 4326)::geography
            LIMIT 1;
        `);
        console.log('\n--- EXPLAIN ANALYZE OUTPUT ---');
        result.forEach((row) => console.log(row['QUERY PLAN']));
        console.log('------------------------------\n');
    };
    try {
        await runBenchmark(10_000);
        await runBenchmark(100_000);
    }
    catch (err) {
        console.error('Benchmark failed:', err);
    }
    finally {
        await app.close();
    }
}
bootstrap();
//# sourceMappingURL=benchmark-postgis.js.map