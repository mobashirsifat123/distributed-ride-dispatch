import { PrismaService } from '../../src/prisma.service';

/**
 * Seed result — returned per driver so tests can reference IDs.
 */
export interface SeededDriver {
    userId: string;
    driverId: string;
    lat: number;
    lng: number;
}

/**
 * Create `count` drivers with PostGIS locations randomly spread
 * around (`centerLat`, `centerLng`) within `spreadMeters`.
 *
 * Uses batched raw SQL for performance at high counts (100+).
 */
export async function seedDrivers(
    prisma: PrismaService,
    count: number,
    centerLat = 23.81,
    centerLng = 90.41,
    spreadMeters = 2000,
): Promise<SeededDriver[]> {
    const seeded: SeededDriver[] = [];
    const degreeSpread = spreadMeters / 111_320;

    const BATCH_SIZE = 50;

    for (let batch = 0; batch < count; batch += BATCH_SIZE) {
        const batchEnd = Math.min(batch + BATCH_SIZE, count);
        const batchDrivers: { user: any; lat: number; lng: number }[] = [];

        // Create users in parallel batches
        const userPromises = [];
        for (let i = batch; i < batchEnd; i++) {
            userPromises.push(
                prisma.user.create({
                    data: {
                        name: `Test Driver ${i}`,
                        email: `driver-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}@test.local`,
                        role: 'DRIVER',
                    },
                }),
            );
        }
        const users = await Promise.all(userPromises);

        // Create driver records in parallel
        const driverPromises = users.map((user, idx) => {
            const lat = centerLat + (Math.random() - 0.5) * degreeSpread * 2;
            const lng = centerLng + (Math.random() - 0.5) * degreeSpread * 2;
            batchDrivers.push({ user, lat, lng });

            return prisma.driver.create({
                data: {
                    userId: user.id,
                    vehicleDetails: `Test Car #${batch + idx}`,
                    isAvailable: true,
                },
            });
        });
        const drivers = await Promise.all(driverPromises);

        // Set locations via batch raw SQL
        const locationUpdates = drivers.map((driver, idx) => {
            const { lat, lng } = batchDrivers[idx];
            return prisma.$executeRaw`
                UPDATE "Driver"
                SET location = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography
                WHERE id = ${driver.id}
            `;
        });
        await Promise.all(locationUpdates);

        // Collect results
        drivers.forEach((driver, idx) => {
            seeded.push({
                userId: batchDrivers[idx].user.id,
                driverId: driver.id,
                lat: batchDrivers[idx].lat,
                lng: batchDrivers[idx].lng,
            });
        });
    }

    return seeded;
}

/**
 * Create `count` rider User records.
 * Batched for performance at high counts (500+).
 */
export async function seedRiders(
    prisma: PrismaService,
    count: number,
): Promise<{ id: string; name: string }[]> {
    const riders: { id: string; name: string }[] = [];
    const BATCH_SIZE = 100;

    for (let batch = 0; batch < count; batch += BATCH_SIZE) {
        const batchEnd = Math.min(batch + BATCH_SIZE, count);
        const promises = [];

        for (let i = batch; i < batchEnd; i++) {
            promises.push(
                prisma.user.create({
                    data: {
                        name: `Test Rider ${i}`,
                        email: `rider-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}@test.local`,
                        role: 'RIDER',
                    },
                }),
            );
        }

        const users = await Promise.all(promises);
        riders.push(...users.map((u) => ({ id: u.id, name: u.name })));
    }

    return riders;
}
