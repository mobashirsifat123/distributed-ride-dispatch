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
var WsPresenceService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WsPresenceService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma.service");
let WsPresenceService = WsPresenceService_1 = class WsPresenceService {
    prisma;
    logger = new common_1.Logger(WsPresenceService_1.name);
    sessions = new Map();
    constructor(prisma) {
        this.prisma = prisma;
    }
    markOnline(socketId, userId, role, driverId) {
        this.sessions.set(socketId, {
            socketId,
            userId,
            role,
            connectedAt: new Date(),
            driverId,
        });
    }
    async markOffline(socketId) {
        const session = this.sessions.get(socketId);
        if (session) {
            this.sessions.delete(socketId);
            if (session.role === 'DRIVER' && session.driverId) {
                try {
                    await this.prisma.driver.update({
                        where: { id: session.driverId },
                        data: {
                            lastPing: new Date(),
                            lastSeen: new Date(),
                        },
                    });
                }
                catch (err) {
                    this.logger.error(`Failed to update lastPing for driver ${session.driverId}`, err);
                }
            }
        }
    }
    isOnline(userId) {
        for (const session of this.sessions.values()) {
            if (session.userId === userId)
                return true;
        }
        return false;
    }
    getOnlineCount() {
        return this.sessions.size;
    }
};
exports.WsPresenceService = WsPresenceService;
exports.WsPresenceService = WsPresenceService = WsPresenceService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WsPresenceService);
//# sourceMappingURL=ws-presence.service.js.map