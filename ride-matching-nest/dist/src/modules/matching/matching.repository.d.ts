import { PrismaService } from '../../prisma.service';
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
export declare class MatchingRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findNearbyDrivers(riderLat: number, riderLng: number, radiusMeters: number, limit: number): Promise<NearbyDriver[]>;
    matchAndClaim(riderId: string, riderLat: number, riderLng: number, radiusMeters: number, txTimeoutMs: number, maxRetries: number, radiusStep: number, maxRadius: number, idempotencyKey?: string): Promise<MatchCandidate | null>;
}
