/**
 * WebSocket Room Authorization Guard
 *
 * Authorizes creating/joining specific rooms:
 *   - rider:<id>   → only if user.sub === id
 *   - driver:<id>  → only if user.driverId === id
 *   - ride:<id>    → Checks DB if user is the rider or driver of that ride
 */
import { CanActivate, ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { Socket } from 'socket.io';
import { PrismaService } from '../prisma.service';
import { WsUser } from './ws-auth.guard';

@Injectable()
export class WsRoomGuard implements CanActivate {
    private readonly logger = new Logger(WsRoomGuard.name);

    constructor(private readonly prisma: PrismaService) { }

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const client: Socket = context.switchToWs().getClient();
        const data = context.switchToWs().getData();
        const user = client.data.user as WsUser | undefined;

        if (!user) return false; // Auth guard should have run first

        // Determine target room based on event type
        // Assumes data is { userId } or { driverId } or { rideId } based on event
        // We look at the actual room string constructed in the gateway, but here we inspect the payload

        const event = context.switchToWs().getPattern(); // 'join:rider', 'join:ride', etc.

        if (event === 'join:rider') {
            const targetUserId = data.userId;
            return user.sub === targetUserId;
        }

        if (event === 'join:driver') {
            const targetUserId = data.driverId; // Payload key is driverId, but it represents the User ID
            return user.role === 'DRIVER' && user.sub === targetUserId;
        }

        if (event === 'join:ride') {
            const rideId = data.rideId;
            return this.authorizeRideJoin(user, rideId);
        }

        // Allow other events that don't involve joining restricted rooms
        return true;
    }

    private async authorizeRideJoin(user: WsUser, rideId: string): Promise<boolean> {
        if (!rideId) return false;

        const ride = await this.prisma.ride.findUnique({
            where: { id: rideId },
            select: { riderId: true, driverId: true },
        });

        if (!ride) return false;

        // ride.riderId and ride.driverId are both User.id (FK to User table)
        // user.sub is the User.id from the JWT
        const isRider = ride.riderId === user.sub;
        const isDriver = user.role === 'DRIVER' && ride.driverId === user.sub;

        return isRider || isDriver;
    }
}
