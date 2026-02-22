/**
 * Presence Service
 *
 * Tracks online users and updates lastSeen in DB on disconnect.
 */
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma.service';

interface UserSession {
    socketId: string;
    userId: string;
    role: string;
    connectedAt: Date;
    driverId?: string; // For updating Driver table
}

@Injectable()
export class WsPresenceService {
    private readonly logger = new Logger(WsPresenceService.name);
    private readonly sessions = new Map<string, UserSession>(); // socketId -> session

    constructor(private readonly prisma: PrismaService) { }

    markOnline(socketId: string, userId: string, role: string, driverId?: string) {
        this.sessions.set(socketId, {
            socketId,
            userId,
            role,
            connectedAt: new Date(),
            driverId,
        });
    }

    async markOffline(socketId: string) {
        const session = this.sessions.get(socketId);
        if (session) {
            this.sessions.delete(socketId);

            // If it was a driver, update lastSeen
            if (session.role === 'DRIVER' && session.driverId) {
                try {
                    await this.prisma.driver.update({
                        where: { id: session.driverId },
                        data: {
                            lastPing: new Date(),
                            lastSeen: new Date(),
                        },
                    });
                } catch (err) {
                    this.logger.error(`Failed to update lastPing for driver ${session.driverId}`, err);
                }
            }
        }
    }

    isOnline(userId: string): boolean {
        for (const session of this.sessions.values()) {
            if (session.userId === userId) return true;
        }
        return false;
    }

    getOnlineCount(): number {
        return this.sessions.size;
    }
}
