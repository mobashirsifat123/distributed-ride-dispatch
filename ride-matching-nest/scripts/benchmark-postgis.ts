import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma.service';
import { seedDrivers } from '../test/helpers/seed-drivers';
import { cleanDatabase } from '../test/helpers/db-cleanup';

async function bootstrap() {
    console.log('--- Starting PostGIS Benchmarks ---');
    const app = await NestFactory.createApplicationContext(AppModule);
    const prisma = app.get(PrismaService);

    const riderLat = 23.81;
    const riderLng = 90.41;
    const radiusMeters = 3000;

    const runBenchmark = async (driverCount: number) => {
        console.log(`\n========================================`);
        console.log(`[ BENCHMARK: ${driverCount} Drivers ]`);
        console.log(`========================================`);

        console.log('1. Cleaning database...');
        await cleanDatabase(prisma);

        console.log(`2. Seeding ${driverCount} drivers (this may take a bit)...`);
        const startTime = Date.now();
        await seedDrivers(prisma, driverCount, riderLat, riderLng, 5000); // spread across 5km
        console.log(`   Seeded in ${Date.now() - startTime}ms`);

        console.log('3. Running EXPLAIN ANALYZE for the matching query...');

        // Query taken directly from MatchingRepository
        const result = await prisma.$queryRawUnsafe<any[]>(`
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
    } catch (err) {
        console.error('Benchmark failed:', err);
    } finally {
        await app.close();
    }
}

bootstrap();
