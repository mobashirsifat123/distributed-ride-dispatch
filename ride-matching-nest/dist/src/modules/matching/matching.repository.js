"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MatchingRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
const crypto_1 = require("crypto");
const failure_injector_1 = require("../../utils/failure-injector");
let MatchingRepository = class MatchingRepository {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findNearbyDrivers(riderLat, riderLng, radiusMeters, limit) {
        return this.prisma.$queryRaw `
      SELECT
        d.id, d."userId", d."vehicleDetails",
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
      LIMIT ${limit}
    `;
    }
    async matchAndClaim(riderId, riderLat, riderLng, radiusMeters, txTimeoutMs, maxRetries, radiusStep, maxRadius, idempotencyKey) {
        failure_injector_1.FailureInjector.throwIf('matching_timeout');
        return this.prisma.$transaction(async (tx) => {
            let radius = radiusMeters;
            for (let attempt = 1; attempt <= maxRetries; attempt++) {
                const candidates = await tx.$queryRaw `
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
                    ${radius}
                  )
            ORDER BY d.location <-> ST_SetSRID(ST_MakePoint(${riderLng}, ${riderLat}), 4326)::geography
            LIMIT 1
            FOR UPDATE SKIP LOCKED
          `;
                if (candidates.length > 0) {
                    const matched = candidates[0];
                    const rideId = (0, crypto_1.randomUUID)();
                    const idemKey = idempotencyKey ?? null;
                    await tx.$executeRaw `
              UPDATE "Driver"
              SET "isAvailable" = false
              WHERE id = ${matched.driverId}
            `;
                    failure_injector_1.FailureInjector.throwIf('matching_tx_mid_drop');
                    await tx.$executeRaw `
              INSERT INTO "Ride" (id, "idempotencyKey", status, "riderId", "driverId", "createdAt", "matchedAt")
              VALUES (
                ${rideId},
                ${idemKey},
                'MATCHED',
                ${riderId},
                ${matched.userId},
                NOW(),
                NOW()
              )
            `;
                    return matched;
                }
                radius = Math.min(radius + radiusStep, maxRadius);
            }
            return null;
        }, { timeout: txTimeoutMs });
    }
};
exports.MatchingRepository = MatchingRepository;
exports.MatchingRepository = MatchingRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], MatchingRepository);
//# sourceMappingURL=matching.repository.js.map