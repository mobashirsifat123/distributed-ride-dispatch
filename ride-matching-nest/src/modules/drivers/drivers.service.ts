import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { DriversRepository, type DriverWithLocation } from './drivers.repository';

// ─── Types (re-exported from repository) ────────────────────────────

export type { DriverWithLocation } from './drivers.repository';

export interface LocationUpdateResult {
    driverId: string;
    latitude: number;
    longitude: number;
    lastPing: Date;
}

// ─── Validation ─────────────────────────────────────────────────────

function validateCoordinates(lat: number, lng: number): void {
    if (lat == null || lng == null || typeof lat !== 'number' || typeof lng !== 'number') {
        throw new BadRequestException('latitude and longitude must be numbers');
    }
    if (!isFinite(lat) || !isFinite(lng)) {
        throw new BadRequestException('latitude and longitude must be finite numbers');
    }
    if (lat < -90 || lat > 90) {
        throw new BadRequestException(`latitude must be between -90 and 90, got ${lat}`);
    }
    if (lng < -180 || lng > 180) {
        throw new BadRequestException(`longitude must be between -180 and 180, got ${lng}`);
    }
}

// ─── Service (business logic only) ──────────────────────────────────

@Injectable()
export class DriversService {
    private readonly logger = new Logger(DriversService.name);

    constructor(private repo: DriversRepository) { }

    async create(data: {
        userId: string;
        vehicleDetails: string;
        latitude: number;
        longitude: number;
    }) {
        validateCoordinates(data.latitude, data.longitude);
        const driver = await this.repo.create(data);
        this.logger.log(`Created driver=${driver.id} at (${data.latitude}, ${data.longitude})`);
        return driver;
    }

    async findAll(): Promise<DriverWithLocation[]> {
        return this.repo.findAll();
    }

    async findAvailable(): Promise<DriverWithLocation[]> {
        return this.repo.findAvailable();
    }

    async updateAvailability(id: string, isAvailable: boolean) {
        const count = await this.repo.count(id);
        if (count === 0) throw new NotFoundException(`Driver ${id} not found`);
        return this.repo.updateAvailability(id, isAvailable);
    }

    async updateLocation(id: string, lat: number, lng: number): Promise<LocationUpdateResult> {
        validateCoordinates(lat, lng);

        const affected = await this.repo.updateLocation(id, lat, lng);
        if (affected === 0) throw new NotFoundException(`Driver ${id} not found`);

        this.logger.debug(`Location updated: driver=${id} → (${lat}, ${lng})`);
        return { driverId: id, latitude: lat, longitude: lng, lastPing: new Date() };
    }
}
