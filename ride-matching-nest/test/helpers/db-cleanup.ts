import { PrismaService } from '../../src/prisma.service';

/**
 * Truncate all tables in the correct order (child → parent) to
 * respect foreign-key constraints.
 *
 * Call this in `beforeEach` or `afterEach` to isolate tests.
 */
export async function cleanDatabase(prisma: PrismaService): Promise<void> {
    // Ride references User (rider/driver), Driver references User
    // Truncate in dependency order: Ride → Driver → User
    await prisma.$executeRaw`TRUNCATE TABLE "Ride" CASCADE`;
    await prisma.$executeRaw`TRUNCATE TABLE "Driver" CASCADE`;
    await prisma.$executeRaw`TRUNCATE TABLE "User" CASCADE`;
}
