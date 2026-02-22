import { PrismaService } from '../../prisma.service';
export declare class HealthController {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getHealth(): {
        status: string;
        timestamp: string;
    };
    getReadiness(): Promise<{
        status: string;
        database: string;
        timestamp: string;
    }>;
}
