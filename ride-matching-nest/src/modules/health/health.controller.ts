import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Controller()
export class HealthController {
    constructor(private readonly prisma: PrismaService) { }

    @Get('health')
    getHealth() {
        return { status: 'ok', timestamp: new Date().toISOString() };
    }

    @Get('ready')
    async getReadiness() {
        try {
            await this.prisma.$queryRaw`SELECT 1`;
            return {
                status: 'ready',
                database: 'connected',
                timestamp: new Date().toISOString(),
            };
        } catch (error) {
            throw new ServiceUnavailableException({
                status: 'error',
                database: 'disconnected',
                message: error.message,
                timestamp: new Date().toISOString(),
            });
        }
    }
}
