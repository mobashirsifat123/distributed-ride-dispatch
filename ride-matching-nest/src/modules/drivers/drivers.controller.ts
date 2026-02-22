import {
    Controller, Post, Body, Get, Patch, Param, HttpCode, HttpStatus, UseGuards, Req, UnauthorizedException
} from '@nestjs/common';
import { DriversService, type DriverWithLocation, type LocationUpdateResult } from './drivers.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('drivers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DriversController {
    constructor(private readonly driversService: DriversService) { }

    @Post()
    create(
        @Body() body: { userId: string; vehicleDetails: string; latitude: number; longitude: number },
    ) {
        return this.driversService.create(body);
    }

    @Get()
    @Roles('ADMIN')
    findAll(): Promise<DriverWithLocation[]> {
        return this.driversService.findAll();
    }

    @Get('available')
    @Roles('ADMIN')
    findAvailable(): Promise<DriverWithLocation[]> {
        return this.driversService.findAvailable();
    }

    @Patch(':id/location')
    @HttpCode(HttpStatus.OK)
    @Roles('DRIVER')
    updateLocation(
        @Param('id') id: string,
        @Body() body: { latitude: number; longitude: number },
        @Req() req: any,
    ): Promise<LocationUpdateResult> {
        if (req.user.driverId !== id) {
            throw new UnauthorizedException('You can only update your own location');
        }
        return this.driversService.updateLocation(id, body.latitude, body.longitude);
    }

    @Patch(':id/availability')
    @HttpCode(HttpStatus.OK)
    @Roles('DRIVER')
    updateAvailability(
        @Param('id') id: string,
        @Body() body: { isAvailable: boolean },
        @Req() req: any,
    ) {
        if (req.user.driverId !== id) {
            throw new UnauthorizedException('You can only update your own availability');
        }
        return this.driversService.updateAvailability(id, body.isAvailable);
    }
}
