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
var WsRoomGuard_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WsRoomGuard = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma.service");
let WsRoomGuard = WsRoomGuard_1 = class WsRoomGuard {
    prisma;
    logger = new common_1.Logger(WsRoomGuard_1.name);
    constructor(prisma) {
        this.prisma = prisma;
    }
    async canActivate(context) {
        const client = context.switchToWs().getClient();
        const data = context.switchToWs().getData();
        const user = client.data.user;
        if (!user)
            return false;
        const event = context.switchToWs().getPattern();
        if (event === 'join:rider') {
            const targetUserId = data.userId;
            return user.sub === targetUserId;
        }
        if (event === 'join:driver') {
            const targetUserId = data.driverId;
            return user.role === 'DRIVER' && user.sub === targetUserId;
        }
        if (event === 'join:ride') {
            const rideId = data.rideId;
            return this.authorizeRideJoin(user, rideId);
        }
        return true;
    }
    async authorizeRideJoin(user, rideId) {
        if (!rideId)
            return false;
        const ride = await this.prisma.ride.findUnique({
            where: { id: rideId },
            select: { riderId: true, driverId: true },
        });
        if (!ride)
            return false;
        const isRider = ride.riderId === user.sub;
        const isDriver = user.role === 'DRIVER' && ride.driverId === user.sub;
        return isRider || isDriver;
    }
};
exports.WsRoomGuard = WsRoomGuard;
exports.WsRoomGuard = WsRoomGuard = WsRoomGuard_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WsRoomGuard);
//# sourceMappingURL=ws-room.guard.js.map