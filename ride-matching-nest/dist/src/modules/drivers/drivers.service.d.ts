import { DriversRepository, type DriverWithLocation } from './drivers.repository';
export type { DriverWithLocation } from './drivers.repository';
export interface LocationUpdateResult {
    driverId: string;
    latitude: number;
    longitude: number;
    lastPing: Date;
}
export declare class DriversService {
    private repo;
    private readonly logger;
    constructor(repo: DriversRepository);
    create(data: {
        userId: string;
        vehicleDetails: string;
        latitude: number;
        longitude: number;
    }): Promise<{
        latitude: number;
        longitude: number;
        id: string;
        userId: string;
        vehicleDetails: string;
        isAvailable: boolean;
        lastPing: Date;
        lastSeen: Date | null;
    }>;
    findAll(): Promise<DriverWithLocation[]>;
    findAvailable(): Promise<DriverWithLocation[]>;
    updateAvailability(id: string, isAvailable: boolean): Promise<{
        id: string;
        userId: string;
        vehicleDetails: string;
        isAvailable: boolean;
        lastPing: Date;
        lastSeen: Date | null;
    }>;
    updateLocation(id: string, lat: number, lng: number): Promise<LocationUpdateResult>;
}
