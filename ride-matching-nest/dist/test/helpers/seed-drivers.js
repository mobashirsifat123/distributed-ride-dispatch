"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedDrivers = seedDrivers;
exports.seedRiders = seedRiders;
async function seedDrivers(prisma, count, centerLat = 23.81, centerLng = 90.41, spreadMeters = 2000) {
    const seeded = [];
    const degreeSpread = spreadMeters / 111_320;
    const BATCH_SIZE = 50;
    for (let batch = 0; batch < count; batch += BATCH_SIZE) {
        const batchEnd = Math.min(batch + BATCH_SIZE, count);
        const batchDrivers = [];
        const userPromises = [];
        for (let i = batch; i < batchEnd; i++) {
            userPromises.push(prisma.user.create({
                data: {
                    name: `Test Driver ${i}`,
                    email: `driver-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}@test.local`,
                    role: 'DRIVER',
                },
            }));
        }
        const users = await Promise.all(userPromises);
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
        const locationUpdates = drivers.map((driver, idx) => {
            const { lat, lng } = batchDrivers[idx];
            return prisma.$executeRaw `
                UPDATE "Driver"
                SET location = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography
                WHERE id = ${driver.id}
            `;
        });
        await Promise.all(locationUpdates);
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
async function seedRiders(prisma, count) {
    const riders = [];
    const BATCH_SIZE = 100;
    for (let batch = 0; batch < count; batch += BATCH_SIZE) {
        const batchEnd = Math.min(batch + BATCH_SIZE, count);
        const promises = [];
        for (let i = batch; i < batchEnd; i++) {
            promises.push(prisma.user.create({
                data: {
                    name: `Test Rider ${i}`,
                    email: `rider-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}@test.local`,
                    role: 'RIDER',
                },
            }));
        }
        const users = await Promise.all(promises);
        riders.push(...users.map((u) => ({ id: u.id, name: u.name })));
    }
    return riders;
}
//# sourceMappingURL=seed-drivers.js.map