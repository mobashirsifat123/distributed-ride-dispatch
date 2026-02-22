import { DriversService, type DriverWithLocation, type LocationUpdateResult } from './drivers.service';
export declare class DriversController {
    private readonly driversService;
    constructor(driversService: DriversService);
    create(body: {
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
    updateLocation(id: string, body: {
        latitude: number;
        longitude: number;
    }, req: any): Promise<LocationUpdateResult>;
    updateAvailability(id: string, body: {
        isAvailable: boolean;
    }, req: any): Promise<{
        id: string;
        userId: string;
        vehicleDetails: string;
        isAvailable: boolean;
        lastPing: Date;
        lastSeen: Date | null;
    }>;
}
