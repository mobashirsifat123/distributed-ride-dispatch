import { Module } from '@nestjs/common';
import { DriversController } from './drivers.controller';
import { DriversService } from './drivers.service';
import { DriversRepository } from './drivers.repository';
import { PrismaService } from '../../prisma.service';

@Module({
    controllers: [DriversController],
    providers: [DriversService, DriversRepository, PrismaService],
    exports: [DriversService, DriversRepository],
})
export class DriversModule { }
