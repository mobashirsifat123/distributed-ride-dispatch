"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cleanDatabase = cleanDatabase;
async function cleanDatabase(prisma) {
    await prisma.$executeRaw `TRUNCATE TABLE "Ride" CASCADE`;
    await prisma.$executeRaw `TRUNCATE TABLE "Driver" CASCADE`;
    await prisma.$executeRaw `TRUNCATE TABLE "User" CASCADE`;
}
//# sourceMappingURL=db-cleanup.js.map