import { Module } from '@nestjs/common';
import { MatchingService } from './matching.service';
import { MatchingRepository } from './matching.repository';
import { PrismaService } from '../../prisma.service';

@Module({
    providers: [MatchingService, MatchingRepository, PrismaService],
    exports: [MatchingService],
})
export class MatchingModule { }
