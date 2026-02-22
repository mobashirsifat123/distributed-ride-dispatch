import { Module } from '@nestjs/common';
import { RidesController } from './rides.controller';
import { RidesService } from './rides.service';
import { RidesRepository } from './rides.repository';
import { MatchingModule } from '../matching/matching.module';
import { PrismaService } from '../../prisma.service';

@Module({
    imports: [MatchingModule],
    controllers: [RidesController],
    providers: [RidesService, RidesRepository, PrismaService],
})
export class RidesModule { }
