import {
    Controller, Post, Patch, Get, Body, Param, Query, HttpCode, HttpStatus, UseGuards, Req, UnauthorizedException
} from '@nestjs/common';
import { RidesService } from './rides.service';
import { MatchingService, type NearbyDriver } from '../matching/matching.service';
import type { RideStatusValue } from './ride-state-machine';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('rides')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RidesController {
    constructor(
        private readonly ridesService: RidesService,
        private readonly matchingService: MatchingService,
    ) { }

    @Post('request')
    @Roles('RIDER')
    requestRide(
        @Body() body: { riderId: string; latitude: number; longitude: number; idempotencyKey?: string },
        @Req() req: any,
    ) {
        if (req.user.sub !== body.riderId) {
            throw new UnauthorizedException('You can only request rides for yourself');
        }
        return this.ridesService.requestRide(body.riderId, body.latitude, body.longitude, body.idempotencyKey);
    }

    @Patch(':id/status')
    @HttpCode(HttpStatus.OK)
    @Roles('ADMIN')
    transitionRide(@Param('id') id: string, @Body() body: { status: RideStatusValue }) {
        return this.ridesService.transitionRide(id, body.status);
    }

    @Patch(':id/accept')
    @HttpCode(HttpStatus.OK)
    @Roles('DRIVER')
    acceptRide(@Param('id') id: string) {
        return this.ridesService.transitionRide(id, 'DRIVER_ACCEPTED');
    }

    @Patch(':id/arrive')
    @HttpCode(HttpStatus.OK)
    @Roles('DRIVER')
    arriveAtPickup(@Param('id') id: string) {
        return this.ridesService.transitionRide(id, 'DRIVER_ARRIVED');
    }

    @Patch(':id/start')
    @HttpCode(HttpStatus.OK)
    @Roles('DRIVER')
    startRide(@Param('id') id: string) {
        return this.ridesService.transitionRide(id, 'IN_PROGRESS');
    }

    @Patch(':id/complete')
    @HttpCode(HttpStatus.OK)
    @Roles('DRIVER')
    completeRide(@Param('id') id: string) {
        return this.ridesService.transitionRide(id, 'COMPLETED');
    }

    @Patch(':id/cancel')
    @HttpCode(HttpStatus.OK)
    @Roles('RIDER', 'DRIVER', 'ADMIN')
    cancelRide(@Param('id') id: string) {
        return this.ridesService.transitionRide(id, 'CANCELLED');
    }

    @Get(':id')
    @Roles('RIDER', 'DRIVER', 'ADMIN')
    getRide(@Param('id') id: string) {
        return this.ridesService.getRide(id);
    }

    @Get('rider/:riderId')
    @Roles('RIDER', 'ADMIN')
    getRidesByRider(@Param('riderId') riderId: string, @Req() req: any) {
        if (req.user.role !== 'ADMIN' && req.user.sub !== riderId) {
            throw new UnauthorizedException('You can only view your own rides');
        }
        return this.ridesService.getRidesByRider(riderId);
    }

    @Get('driver/:driverUserId/active')
    @Roles('DRIVER', 'ADMIN')
    getActiveRidesByDriver(@Param('driverUserId') driverUserId: string, @Req() req: any) {
        if (req.user.role !== 'ADMIN' && req.user.sub !== driverUserId) {
            throw new UnauthorizedException('You can only view your own active rides');
        }
        return this.ridesService.getActiveRidesByDriver(driverUserId);
    }

    @Get('nearby-drivers')
    @Roles('RIDER', 'ADMIN')
    findNearbyDrivers(
        @Query('lat') lat: string,
        @Query('lng') lng: string,
        @Query('radius') radius?: string,
        @Query('limit') limit?: string,
    ): Promise<NearbyDriver[]> {
        return this.matchingService.findNearestDrivers(
            parseFloat(lat), parseFloat(lng),
            radius ? parseInt(radius, 10) : undefined,
            limit ? parseInt(limit, 10) : undefined,
        );
    }
}
