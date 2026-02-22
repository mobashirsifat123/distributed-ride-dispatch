import { OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { OnModuleDestroy } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { MetricsService } from '../observability/metrics.service';
import { WsAuthGuard } from './ws-auth.guard';
import { WsRoomGuard } from './ws-room.guard';
import { WsRateLimiter } from './ws-rate-limiter';
import { WsPresenceService } from './ws-presence.service';
export interface DriverLocationEvent {
    driverId: string;
    latitude: number;
    longitude: number;
    timestamp: string;
}
export interface RideStatusEvent {
    rideId: string;
    previousStatus: string;
    currentStatus: string;
    driverId?: string;
    timestamp: string;
}
export interface RideRequestEvent {
    rideId: string;
    riderId: string;
    latitude: number;
    longitude: number;
    distance_meters: number;
    timestamp: string;
}
export declare class RideEventsGateway implements OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy {
    private readonly metrics;
    private readonly authGuard;
    private readonly roomGuard;
    private readonly rateLimiter;
    private readonly presence;
    server: Server;
    private readonly logger;
    constructor(metrics: MetricsService, authGuard: WsAuthGuard, roomGuard: WsRoomGuard, rateLimiter: WsRateLimiter, presence: WsPresenceService);
    handleConnection(client: Socket): Promise<void>;
    handleDisconnect(client: Socket): Promise<void>;
    onModuleDestroy(): void;
    handleJoinRider(client: Socket, data: {
        userId: string;
    }): {
        event: string;
        room: string;
    };
    handleJoinDriver(client: Socket, data: {
        driverId: string;
    }): {
        event: string;
        room: string;
    };
    handleJoinRide(client: Socket, data: {
        rideId: string;
    }): {
        event: string;
        room: string;
    };
    handleDriverPing(client: Socket, data: {
        latitude: number;
        longitude: number;
        rideId: string;
    }): {
        error: string;
        event?: undefined;
    } | {
        event: string;
        error?: undefined;
    };
    emitRideRequest(driverUserId: string, payload: RideRequestEvent): void;
    emitRideStatusChanged(rideId: string, payload: RideStatusEvent): void;
    emitDriverLocation(rideId: string, payload: DriverLocationEvent): void;
}
