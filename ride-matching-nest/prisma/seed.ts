import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();

async function main() {
    console.log('🌱 Seeding database...');

    // Create a Rider
    const rider = await prisma.user.upsert({
        where: { email: 'rider@example.com' },
        update: {},
        create: {
            email: 'rider@example.com',
            name: 'Test Rider',
            role: 'RIDER',
        },
    });

    // Create a Driver
    const driverUser = await prisma.user.upsert({
        where: { email: 'driver@example.com' },
        update: {},
        create: {
            email: 'driver@example.com',
            name: 'Test Driver',
            role: 'DRIVER',
        },
    });

    const driver = await prisma.driver.upsert({
        where: { userId: driverUser.id },
        update: {},
        create: {
            userId: driverUser.id,
            vehicleDetails: 'Toyota Prius (Seed)',
            isAvailable: true,
            lastPing: new Date(),
        },
    });

    // Set location via raw SQL
    await prisma.$executeRaw`
    UPDATE "Driver"
    SET location = ST_SetSRID(ST_MakePoint(90.4125, 23.8103), 4326)::geography
    WHERE id = ${driver.id}
  `;

    console.log({ rider, driver });
    console.log('✅ Seeding complete.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
