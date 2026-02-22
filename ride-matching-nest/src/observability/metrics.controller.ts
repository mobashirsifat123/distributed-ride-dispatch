/**
 * Metrics Controller
 *
 * Exposes GET /metrics in Prometheus exposition format.
 * Intended to be scraped by Prometheus or any compatible collector.
 */
import { Controller, Get, Res } from '@nestjs/common';
import { MetricsService } from './metrics.service';

@Controller('metrics')
export class MetricsController {
    constructor(private readonly metrics: MetricsService) { }

    @Get()
    async getMetrics(@Res() res: any): Promise<void> {
        const metricsText = await this.metrics.getMetrics();
        res.set('Content-Type', this.metrics.getContentType());
        res.end(metricsText);
    }
}
