import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

// ─── Types ──────────────────────────────────────────────────────────

export interface DriverWithLocation {
    id: string;
    userId: string;
    vehicleDetails: string;
    isAvailable: boolean;
    lastPing: Date;
    latitude: number | null;
    longitude: number | null;
}

export interface CreateDriverData {
    userId: string;
    vehicleDetails: string;
    latitude: number;
    longitude: number;
}

// ─── Repository ─────────────────────────────────────────────────────

@Injectable()
export class DriversRepository {
    constructor(private prisma: PrismaService) { }

    /**
     * Create a driver record and set PostGIS location via raw SQL.
     */
    async create(data: CreateDriverData) {
        const driver = await this.prisma.driver.create({
            data: {
                userId: data.userId,
                vehicleDetails: data.vehicleDetails,
                isAvailable: true,
            },
        });

        await this.prisma.$executeRaw`
      UPDATE "Driver"
      SET location = ST_SetSRID(ST_MakePoint(${data.longitude}, ${data.latitude}), 4326)::geography
      WHERE id = ${driver.id}
    `;

        return { ...driver, latitude: data.latitude, longitude: data.longitude };
    }

    /**
     * List all drivers with lat/lng extracted from PostGIS geography.
     */
    async findAll(): Promise<DriverWithLocation[]> {
        return this.prisma.$queryRaw<DriverWithLocation[]>`
      SELECT
        d.id, d."userId", d."vehicleDetails", d."isAvailable", d."lastPing",
        ST_Y(d.location::geometry) AS latitude,
        ST_X(d.location::geometry) AS longitude
      FROM "Driver" d
      ORDER BY d."lastPing" DESC
    `;
    }

    /**
     * List available drivers with lat/lng.
     */
    async findAvailable(): Promise<DriverWithLocation[]> {
        return this.prisma.$queryRaw<DriverWithLocation[]>`
      SELECT
        d.id, d."userId", d."vehicleDetails", d."isAvailable", d."lastPing",
        ST_Y(d.location::geometry) AS latitude,
        ST_X(d.location::geometry) AS longitude
      FROM "Driver" d
      WHERE d."isAvailable" = true AND d.location IS NOT NULL
      ORDER BY d."lastPing" DESC
    `;
    }

    /**
     * Check if a driver exists. Returns the count.
     */
    async count(id: string): Promise<number> {
        return this.prisma.driver.count({ where: { id } });
    }

    /**
     * Update driver availability.
     */
    async updateAvailability(id: string, isAvailable: boolean) {
        return this.prisma.driver.update({
            where: { id },
            data: { isAvailable },
        });
    }

    /**
     * Update driver PostGIS location and lastPing.
     * Returns affected row count (0 = not found).
     */
    async updateLocation(id: string, lat: number, lng: number): Promise<number> {
        return this.prisma.$executeRaw`
      UPDATE "Driver"
      SET location  = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
          "lastPing" = NOW()
      WHERE id = ${id}
    `;
    }
}
