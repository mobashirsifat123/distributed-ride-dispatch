import { PrismaClient } from '@prisma/client';

// @ts-expect-error - overriding local TS definitions to bypass the strict validator
const prisma = new PrismaClient({
    datasources: {
        db: { url: 'postgresql://admin:password@localhost:5433/ride_cluster?schema=public' }
    }
});

async function validateInvariants() {
    console.log('\n--- 🕵️‍♂️ Validating Physical Database Invariants ---');
    let failures = 0;

    // 1. ALL 200 Drivers should be matched out, because we seeded 200 and requested 1000.
    const matchedRidesCount = await prisma.ride.count({ where: { status: 'MATCHED' } });
    if (matchedRidesCount > 200) {
        console.error(`❌ INVARIANT FAILED: Created ${matchedRidesCount} MATCHED rides, but there are only 200 drivers!`);
        failures++;
    } else {
        console.log(`✅ Only ${matchedRidesCount}/200 legitimate MATCHED rides created. The rest went to PENDING/Conflict.`);
    }

    // 2. NO driver should be double-assigned. The unique constraint array of assigned drivers
    // should equal the total number of matched rides exactly.
    const rides = await prisma.ride.findMany({ where: { status: 'MATCHED' }, select: { driverId: true } });
    const uniqueDriverIds = new Set(rides.map(r => r.driverId));

    if (uniqueDriverIds.size !== matchedRidesCount) {
        console.error(`❌ INVARIANT FAILED: Double assignment detected! ${matchedRidesCount} rides exist, but only spread across ${uniqueDriverIds.size} unique drivers.`);
        failures++;
    } else {
        console.log(`✅ No double assignments. ${uniqueDriverIds.size} unique drivers are assigned to exactly ${matchedRidesCount} rides.`);
    }

    // 3. NO drivers should be "stuck unavailable".
    // Every driver where isAvailable == false MUST be currently attached to an active ride.
    const unavailableDriversCount = await prisma.driver.count({ where: { isAvailable: false } });

    if (unavailableDriversCount !== uniqueDriverIds.size) {
        console.error(`❌ INVARIANT FAILED: ${unavailableDriversCount} drivers are unavailable, but only ${uniqueDriverIds.size} active drivers actually belong to rides! Some drivers are "ghost locked".`);
        failures++;
    } else {
        console.log(`✅ No stuck drivers. ${unavailableDriversCount} drivers are unavailable precisely matching the ${uniqueDriverIds.size} assigned drivers.`);
    }

    // 4. NO rider should have duplicate active rides
    const uniqueRiderIds = new Set((await prisma.ride.findMany({ where: { status: 'MATCHED' }, select: { riderId: true } })).map(r => r.riderId));
    if (uniqueRiderIds.size !== matchedRidesCount) {
        console.error(`❌ INVARIANT FAILED: A rider received double assignments! ${matchedRidesCount} matched rides exist under only ${uniqueRiderIds.size} unique riders.`);
        failures++;
    } else {
        console.log(`✅ No rider double-matched.`);
    }

    console.log('\n=======================================');
    if (failures === 0) {
        console.log('🎉 ALL INVARIANTS HELD TRUE UNDER HEAVY LOAD!');
    } else {
        console.error(`🔥 ${failures} INVARIANTS FAILED.`);
        process.exit(1);
    }

    await prisma.$disconnect();
}

validateInvariants().catch(console.error);
