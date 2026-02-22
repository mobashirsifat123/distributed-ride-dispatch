import { PrismaService } from '../../src/prisma.service';
export interface SeededDriver {
    userId: string;
    driverId: string;
    lat: number;
    lng: number;
}
export declare function seedDrivers(prisma: PrismaService, count: number, centerLat?: number, centerLng?: number, spreadMeters?: number): Promise<SeededDriver[]>;
export declare function seedRiders(prisma: PrismaService, count: number): Promise<{
    id: string;
    name: string;
}[]>;
