import { PrismaService } from '../prisma.service';
export declare class WsPresenceService {
    private readonly prisma;
    private readonly logger;
    private readonly sessions;
    constructor(prisma: PrismaService);
    markOnline(socketId: string, userId: string, role: string, driverId?: string): void;
    markOffline(socketId: string): Promise<void>;
    isOnline(userId: string): boolean;
    getOnlineCount(): number;
}
