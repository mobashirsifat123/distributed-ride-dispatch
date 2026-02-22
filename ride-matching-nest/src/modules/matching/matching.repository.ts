import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';
import { randomUUID } from 'crypto';
import { FailureInjector } from '../../utils/failure-injector';

// ─── Types ──────────────────────────────────────────────────────────

export interface NearbyDriver {
  id: string;
  userId: string;
  vehicleDetails: string;
  distance_meters: number;
}

export interface MatchCandidate {
  driverId: string;
  userId: string;
  vehicleDetails: string;
  distance_meters: number;
}

// ─── Repository ─────────────────────────────────────────────────────

@Injectable()
export class MatchingRepository {
  constructor(private prisma: PrismaService) { }

  /**
   * Read-only browse query — no row locks.
   */
  async findNearbyDrivers(
    riderLat: number,
    riderLng: number,
    radiusMeters: number,
    limit: number,
  ): Promise<NearbyDriver[]> {
    return this.prisma.$queryRaw<NearbyDriver[]>`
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

  /**
   * Transactional match: find + lock + claim + create ride — all atomic.
   *
   * Now accepts an idempotencyKey and uses cuid2 for the ride ID
   * (consistent with the Prisma schema default).
   *
   * The partial unique indexes (uq_rider_one_active_ride, uq_driver_one_active_ride)
   * act as a safety net: even if app logic misses a check, the DB will reject
   * a second active ride for the same rider or driver.
   */
  async matchAndClaim(
    riderId: string,
    riderLat: number,
    riderLng: number,
    radiusMeters: number,
    txTimeoutMs: number,
    maxRetries: number,
    radiusStep: number,
    maxRadius: number,
    idempotencyKey?: string,
  ): Promise<MatchCandidate | null> {

    // Inject failure mode before transaction starts
    FailureInjector.throwIf('matching_timeout');

    return this.prisma.$transaction(
      async (tx) => {
        let radius = radiusMeters;

        for (let attempt = 1; attempt <= maxRetries; attempt++) {
          const candidates = await tx.$queryRaw<MatchCandidate[]>`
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
            const rideId = randomUUID();
            const idemKey = idempotencyKey ?? null;

            // Claim driver
            await tx.$executeRaw`
              UPDATE "Driver"
              SET "isAvailable" = false
              WHERE id = ${matched.driverId}
            `;

            // Inject failure mode right after claiming the driver
            // but BEFORE committing the transaction or creating the ride
            FailureInjector.throwIf('matching_tx_mid_drop');

            // Create matched ride with cuid + idempotency key
            await tx.$executeRaw`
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
      },
      { timeout: txTimeoutMs },
    );
  }
}

