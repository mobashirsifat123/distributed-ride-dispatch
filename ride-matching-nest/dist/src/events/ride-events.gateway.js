"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
var RideEventsGateway_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.RideEventsGateway = void 0;
const websockets_1 = require("@nestjs/websockets");
const common_1 = require("@nestjs/common");
const socket_io_1 = require("socket.io");
const metrics_service_1 = require("../observability/metrics.service");
const ws_auth_guard_1 = require("./ws-auth.guard");
const ws_room_guard_1 = require("./ws-room.guard");
const ws_rate_limiter_1 = require("./ws-rate-limiter");
const ws_presence_service_1 = require("./ws-presence.service");
const ws_event_filter_middleware_1 = require("./ws-event-filter.middleware");
let RideEventsGateway = RideEventsGateway_1 = class RideEventsGateway {
    metrics;
    authGuard;
    roomGuard;
    rateLimiter;
    presence;
    server;
    logger = new common_1.Logger(RideEventsGateway_1.name);
    constructor(metrics, authGuard, roomGuard, rateLimiter, presence) {
        this.metrics = metrics;
        this.authGuard = authGuard;
        this.roomGuard = roomGuard;
        this.rateLimiter = rateLimiter;
        this.presence = presence;
    }
    async handleConnection(client) {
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
            const payload = jwt.verify(token, secret);
            const user = {
                sub: payload.sub,
                role: payload.role || 'RIDER',
                driverId: payload.driverId,
            };
            client.data.user = user;
            this.presence.markOnline(client.id, user.sub, user.role, user.driverId);
            if (user.role === 'DRIVER') {
                this.metrics.incWsClients('driver');
            }
            else {
                this.metrics.incWsClients('rider');
            }
            this.logger.log(`Client connected: ${client.id} (User: ${user.sub}, Role: ${user.role})`);
            client.use((packet, next) => (0, ws_event_filter_middleware_1.wsEventFilter)(client, packet, next));
        }
        catch (err) {
            this.logger.warn(`Connection rejected: invalid token (${client.id})`);
            client.disconnect();
        }
    }
    async handleDisconnect(client) {
        await this.presence.markOffline(client.id);
        const user = client.data.user;
        if (user) {
            if (user.role === 'DRIVER') {
                this.metrics.decWsClients('driver');
            }
            else {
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
    handleJoinRider(client, data) {
        const room = `rider:${data.userId}`;
        client.join(room);
        this.logger.log(`Rider ${client.data.user.sub} joined ${room}`);
        return { event: 'joined', room };
    }
    handleJoinDriver(client, data) {
        const room = `driver:${data.driverId}`;
        client.join(room);
        this.logger.log(`Driver ${client.data.user.driverId} joined ${room}`);
        return { event: 'joined', room };
    }
    handleJoinRide(client, data) {
        const room = `ride:${data.rideId}`;
        client.join(room);
        this.logger.log(`User ${client.data.user.sub} joined ${room}`);
        return { event: 'joined', room };
    }
    handleDriverPing(client, data) {
        const user = client.data.user;
        if (user.role !== 'DRIVER' || !user.driverId) {
            return { error: 'Unauthorized' };
        }
        if (!this.rateLimiter.check(user.driverId)) {
            return { error: 'rate_limited' };
        }
        const event = {
            driverId: user.driverId,
            latitude: data.latitude,
            longitude: data.longitude,
            timestamp: new Date().toISOString(),
        };
        this.server.to(`ride:${data.rideId}`).emit('driver:location', event);
        return { event: 'ack' };
    }
    emitRideRequest(driverUserId, payload) {
        this.server.to(`driver:${driverUserId}`).emit('ride:new_request', payload);
        this.logger.log(`Emitted ride:new_request to driver:${driverUserId} (ride=${payload.rideId})`);
    }
    emitRideStatusChanged(rideId, payload) {
        this.server.to(`ride:${rideId}`).emit('ride:status_changed', payload);
        this.logger.log(`Emitted ride:status_changed to ride:${rideId} (${payload.previousStatus} → ${payload.currentStatus})`);
    }
    emitDriverLocation(rideId, payload) {
        this.server.to(`ride:${rideId}`).emit('driver:location', payload);
    }
};
exports.RideEventsGateway = RideEventsGateway;
__decorate([
    (0, websockets_1.WebSocketServer)(),
    __metadata("design:type", socket_io_1.Server)
], RideEventsGateway.prototype, "server", void 0);
__decorate([
    (0, common_1.UseGuards)(ws_room_guard_1.WsRoomGuard),
    (0, websockets_1.SubscribeMessage)('join:rider'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", void 0)
], RideEventsGateway.prototype, "handleJoinRider", null);
__decorate([
    (0, common_1.UseGuards)(ws_room_guard_1.WsRoomGuard),
    (0, websockets_1.SubscribeMessage)('join:driver'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", void 0)
], RideEventsGateway.prototype, "handleJoinDriver", null);
__decorate([
    (0, common_1.UseGuards)(ws_room_guard_1.WsRoomGuard),
    (0, websockets_1.SubscribeMessage)('join:ride'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", void 0)
], RideEventsGateway.prototype, "handleJoinRide", null);
__decorate([
    (0, websockets_1.SubscribeMessage)('driver:ping'),
    __param(0, (0, websockets_1.ConnectedSocket)()),
    __param(1, (0, websockets_1.MessageBody)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [socket_io_1.Socket, Object]),
    __metadata("design:returntype", void 0)
], RideEventsGateway.prototype, "handleDriverPing", null);
exports.RideEventsGateway = RideEventsGateway = RideEventsGateway_1 = __decorate([
    (0, websockets_1.WebSocketGateway)({
        cors: { origin: '*' },
        namespace: '/',
    }),
    __metadata("design:paramtypes", [metrics_service_1.MetricsService,
        ws_auth_guard_1.WsAuthGuard,
        ws_room_guard_1.WsRoomGuard,
        ws_rate_limiter_1.WsRateLimiter,
        ws_presence_service_1.WsPresenceService])
], RideEventsGateway);
//# sourceMappingURL=ride-events.gateway.js.map