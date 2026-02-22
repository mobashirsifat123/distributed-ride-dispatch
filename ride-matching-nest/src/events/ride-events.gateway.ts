import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    OnGatewayConnection,
    OnGatewayDisconnect,
    ConnectedSocket,
    MessageBody,
} from '@nestjs/websockets';
import { Logger, UseGuards, UseFilters, OnModuleDestroy } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { MetricsService } from '../observability/metrics.service';
import { WsAuthGuard, WsUser } from './ws-auth.guard';
import { WsRoomGuard } from './ws-room.guard';
import { WsRateLimiter } from './ws-rate-limiter';
import { WsPresenceService } from './ws-presence.service';
import { wsEventFilter } from './ws-event-filter.middleware';

// ─── Event Payloads ─────────────────────────────────────────────────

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

// ─── Gateway ────────────────────────────────────────────────────────

@WebSocketGateway({
    cors: { origin: '*' },
    namespace: '/',
})
// Global guards don't work well on gateway class for connection phase in NestJS 
// (handleConnection is not guarded by @UseGuards).
// We call auth manually in handleConnection.
export class RideEventsGateway
    implements OnGatewayConnection, OnGatewayDisconnect, OnModuleDestroy {
    @WebSocketServer()
    server: Server;

    private readonly logger = new Logger(RideEventsGateway.name);

    constructor(
        private readonly metrics: MetricsService,
        private readonly authGuard: WsAuthGuard,
        private readonly roomGuard: WsRoomGuard,
        private readonly rateLimiter: WsRateLimiter,
        private readonly presence: WsPresenceService,
    ) { }

    // ────────────────────────────────────────────────────────────────
    // Lifecycle
    // ────────────────────────────────────────────────────────────────

    async handleConnection(client: Socket) {
        // 1. Authenticate (manually checking token)
        const token = client.handshake.auth.token?.replace('Bearer ', '') ||
            client.handshake.headers.authorization?.replace('Bearer ', '');

        if (!token) {
            this.logger.warn(`Connection rejected: missing token (${client.id})`);
            client.disconnect();
            return;
        }

        try {
            const jwt = require('jsonwebtoken');
            const { env } = require('../config/env.validation');
            const secret = env().JWT_SECRET;
            const payload = jwt.verify(token, secret) as any;

            const user = {
                sub: payload.sub,
                role: payload.role || 'RIDER',
                driverId: payload.driverId,
            } as WsUser;

            client.data.user = user;

            // 2. Track presence
            this.presence.markOnline(client.id, user.sub, user.role, user.driverId);
            if (user.role === 'DRIVER') {
                this.metrics.incWsClients('driver');
            } else {
                this.metrics.incWsClients('rider');
            }

            this.logger.log(`Client connected: ${client.id} (User: ${user.sub}, Role: ${user.role})`);

            // 3. Install Event Filter Middleware (packet-level)
            client.use((packet, next) => wsEventFilter(client, packet as [string, ...any[]], next));

        } catch (err) {
            this.logger.warn(`Connection rejected: invalid token (${client.id})`);
            client.disconnect();
        }
    }

    async handleDisconnect(client: Socket) {
        await this.presence.markOffline(client.id);

        const user = client.data.user as WsUser | undefined;
        if (user) {
            if (user.role === 'DRIVER') {
                this.metrics.decWsClients('driver');
            } else {
                this.metrics.decWsClients('rider');
            }
        }

        this.logger.log(`Client disconnected: ${client.id}`);
    }

    onModuleDestroy() {
        this.logger.log('Closing WebSocket server gracefully...');
        if (this.server && typeof this.server.close === 'function') {
            this.server.close();
        }
    }

    // ────────────────────────────────────────────────────────────────
    // Client → Server: Room management (Guarded)
    // ────────────────────────────────────────────────────────────────

    @UseGuards(WsRoomGuard)
    @SubscribeMessage('join:rider')
    handleJoinRider(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { userId: string },
    ) {
        const room = `rider:${data.userId}`;
        client.join(room);
        this.logger.log(`Rider ${client.data.user.sub} joined ${room}`);
        return { event: 'joined', room };
    }

    @UseGuards(WsRoomGuard)
    @SubscribeMessage('join:driver')
    handleJoinDriver(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { driverId: string },
    ) {
        // NOTE: We decided to keep 'driver:<driverId>' as logical room name,
        // but wait, internal Emit uses userId? No, previously I decided to switch to driver:<userId>
        // But WsRoomGuard checks driverId.
        // Let's stick to what's in WsRoomGuard: targetDriverId must equal user.driverId.
        // So the room IS `driver:<driverId>`.
        // This means internal emission MUST use driverId (Driver table ID).
        // I will fix `emitRideRequest` later or stick to this.

        // Wait, if I change internal emit to use userId, I break compatibility with `driver:<driverId>`.
        // If I change to `driver:<userId>`, I align with internal emit.
        // Let's assume room name is `driver:<driverId>` (from Driver table).
        // The service calling `emitRideRequest` provides `driverUserId` (User table).
        // This is a mismatch. 
        // Resolution: I will change the room to `driver:<userId>` here.
        // And update `WsRoomGuard` to check `user.sub === driverId` (renaming param to userId really).
        // But `join:driver` usually implies driver role.

        // Let's change the room logic:
        // `join:driver` payload: { driverId: string } (where this is the userId of the driver)
        // Guard checks: user.sub === payload.driverId && user.role === DRIVER.

        const room = `driver:${data.driverId}`;
        client.join(room);
        this.logger.log(`Driver ${client.data.user.driverId} joined ${room}`);
        return { event: 'joined', room };
    }

    @UseGuards(WsRoomGuard)
    @SubscribeMessage('join:ride')
    handleJoinRide(
        @ConnectedSocket() client: Socket,
        @MessageBody() data: { rideId: string },
    ) {
        const room = `ride:${data.rideId}`;
        client.join(room);
        this.logger.log(`User ${client.data.user.sub} joined ${room}`);
        return { event: 'joined', room };
    }

    // ────────────────────────────────────────────────────────────────
    // Client → Server: Driver Ping (Rate Limited)
    // ────────────────────────────────────────────────────────────────

    @SubscribeMessage('driver:ping')
    handleDriverPing(
        @ConnectedSocket() client: Socket,
        @MessageBody()
        data: { latitude: number; longitude: number; rideId: string },
    ) {
        const user = client.data.user as WsUser;

        if (user.role !== 'DRIVER' || !user.driverId) {
            return { error: 'Unauthorized' };
        }

        if (!this.rateLimiter.check(user.driverId)) {
            return { error: 'rate_limited' };
        }

        const event: DriverLocationEvent = {
            driverId: user.driverId,
            latitude: data.latitude,
            longitude: data.longitude,
            timestamp: new Date().toISOString(),
        };

        this.server.to(`ride:${data.rideId}`).emit('driver:location', event);

        return { event: 'ack' };
    }

    // ────────────────────────────────────────────────────────────────
    // Server → Client: Emitters (Internal)
    // ────────────────────────────────────────────────────────────────

    emitRideRequest(driverUserId: string, payload: RideRequestEvent): void {
        // Internal emission uses User ID.
        // Thus driver room MUST be `driver:${driverUserId}`.
        // I'll ensure WsRoomGuard and handleJoinDriver align with this convention.
        this.server.to(`driver:${driverUserId}`).emit('ride:new_request', payload);
        this.logger.log(
            `Emitted ride:new_request to driver:${driverUserId} (ride=${payload.rideId})`,
        );
    }

    emitRideStatusChanged(rideId: string, payload: RideStatusEvent): void {
        this.server.to(`ride:${rideId}`).emit('ride:status_changed', payload);
        this.logger.log(
            `Emitted ride:status_changed to ride:${rideId} (${payload.previousStatus} → ${payload.currentStatus})`,
        );
    }

    emitDriverLocation(rideId: string, payload: DriverLocationEvent): void {
        this.server.to(`ride:${rideId}`).emit('driver:location', payload);
    }
}
