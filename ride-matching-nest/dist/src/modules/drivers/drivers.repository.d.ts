import { PrismaService } from '../../prisma.service';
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
export declare class DriversRepository {
    private prisma;
    constructor(prisma: PrismaService);
    create(data: CreateDriverData): Promise<{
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
    count(id: string): Promise<number>;
    updateAvailability(id: string, isAvailable: boolean): Promise<{
        id: string;
        userId: string;
        vehicleDetails: string;
        isAvailable: boolean;
        lastPing: Date;
        lastSeen: Date | null;
    }>;
    updateLocation(id: string, lat: number, lng: number): Promise<number>;
}
