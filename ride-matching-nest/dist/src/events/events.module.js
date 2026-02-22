"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EventsModule = void 0;
const common_1 = require("@nestjs/common");
const ride_events_gateway_1 = require("./ride-events.gateway");
const ws_auth_guard_1 = require("./ws-auth.guard");
const ws_room_guard_1 = require("./ws-room.guard");
const ws_rate_limiter_1 = require("./ws-rate-limiter");
const ws_presence_service_1 = require("./ws-presence.service");
const prisma_service_1 = require("../prisma.service");
let EventsModule = class EventsModule {
};
exports.EventsModule = EventsModule;
exports.EventsModule = EventsModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        providers: [
            ride_events_gateway_1.RideEventsGateway,
            ws_auth_guard_1.WsAuthGuard,
            ws_room_guard_1.WsRoomGuard,
            ws_rate_limiter_1.WsRateLimiter,
            ws_presence_service_1.WsPresenceService,
            prisma_service_1.PrismaService,
        ],
        exports: [ride_events_gateway_1.RideEventsGateway],
    })
], EventsModule);
//# sourceMappingURL=events.module.js.map