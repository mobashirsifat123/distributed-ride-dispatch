import { RidesService } from './rides.service';
import { MatchingService, type NearbyDriver } from '../matching/matching.service';
import type { RideStatusValue } from './ride-state-machine';
export declare class RidesController {
    private readonly ridesService;
    private readonly matchingService;
    constructor(ridesService: RidesService, matchingService: MatchingService);
    requestRide(body: {
        riderId: string;
        latitude: number;
        longitude: number;
        idempotencyKey?: string;
    }, req: any): Promise<import("./rides.service").RideRequestResult>;
    transitionRide(id: string, body: {
        status: RideStatusValue;
    }): Promise<import("./rides.service").RideTransitionResult>;
    acceptRide(id: string): Promise<import("./rides.service").RideTransitionResult>;
    arriveAtPickup(id: string): Promise<import("./rides.service").RideTransitionResult>;
    startRide(id: string): Promise<import("./rides.service").RideTransitionResult>;
    completeRide(id: string): Promise<import("./rides.service").RideTransitionResult>;
    cancelRide(id: string): Promise<import("./rides.service").RideTransitionResult>;
    getRide(id: string): Promise<import("./rides.repository").RideRecord>;
    getRidesByRider(riderId: string, req: any): Promise<import("./rides.repository").RideRecord[]>;
    getActiveRidesByDriver(driverUserId: string, req: any): Promise<import("./rides.repository").RideRecord[]>;
    findNearbyDrivers(lat: string, lng: string, radius?: string, limit?: string): Promise<NearbyDriver[]>;
}
