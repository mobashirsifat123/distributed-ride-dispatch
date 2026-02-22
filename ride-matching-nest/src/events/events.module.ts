import { Module, Global } from '@nestjs/common';
import { RideEventsGateway } from './ride-events.gateway';
import { WsAuthGuard } from './ws-auth.guard';
import { WsRoomGuard } from './ws-room.guard';
import { WsRateLimiter } from './ws-rate-limiter';
import { WsPresenceService } from './ws-presence.service';
import { PrismaService } from '../prisma.service';

/**
 * Global module so any service can inject RideEventsGateway
 * without explicitly importing EventsModule.
 * Registers all WebSocket security providers.
 */
@Global()
@Module({
    providers: [
        RideEventsGateway,
        WsAuthGuard,
        WsRoomGuard,
        WsRateLimiter,
        WsPresenceService,
        PrismaService,
    ],
    exports: [RideEventsGateway],
})
export class EventsModule { }
