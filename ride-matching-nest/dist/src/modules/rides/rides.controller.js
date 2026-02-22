"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.RidesController = void 0;
const common_1 = require("@nestjs/common");
const rides_service_1 = require("./rides.service");
const matching_service_1 = require("../matching/matching.service");
const jwt_auth_guard_1 = require("../auth/guards/jwt-auth.guard");
const roles_guard_1 = require("../auth/guards/roles.guard");
const roles_decorator_1 = require("../auth/decorators/roles.decorator");
let RidesController = class RidesController {
    ridesService;
    matchingService;
    constructor(ridesService, matchingService) {
        this.ridesService = ridesService;
        this.matchingService = matchingService;
    }
    requestRide(body, req) {
        if (req.user.sub !== body.riderId) {
            throw new common_1.UnauthorizedException('You can only request rides for yourself');
        }
        return this.ridesService.requestRide(body.riderId, body.latitude, body.longitude, body.idempotencyKey);
    }
    transitionRide(id, body) {
        return this.ridesService.transitionRide(id, body.status);
    }
    acceptRide(id) {
        return this.ridesService.transitionRide(id, 'DRIVER_ACCEPTED');
    }
    arriveAtPickup(id) {
        return this.ridesService.transitionRide(id, 'DRIVER_ARRIVED');
    }
    startRide(id) {
        return this.ridesService.transitionRide(id, 'IN_PROGRESS');
    }
    completeRide(id) {
        return this.ridesService.transitionRide(id, 'COMPLETED');
    }
    cancelRide(id) {
        return this.ridesService.transitionRide(id, 'CANCELLED');
    }
    getRide(id) {
        return this.ridesService.getRide(id);
    }
    getRidesByRider(riderId, req) {
        if (req.user.role !== 'ADMIN' && req.user.sub !== riderId) {
            throw new common_1.UnauthorizedException('You can only view your own rides');
        }
        return this.ridesService.getRidesByRider(riderId);
    }
    getActiveRidesByDriver(driverUserId, req) {
        if (req.user.role !== 'ADMIN' && req.user.sub !== driverUserId) {
            throw new common_1.UnauthorizedException('You can only view your own active rides');
        }
        return this.ridesService.getActiveRidesByDriver(driverUserId);
    }
    findNearbyDrivers(lat, lng, radius, limit) {
        return this.matchingService.findNearestDrivers(parseFloat(lat), parseFloat(lng), radius ? parseInt(radius, 10) : undefined, limit ? parseInt(limit, 10) : undefined);
    }
};
exports.RidesController = RidesController;
__decorate([
    (0, common_1.Post)('request'),
    (0, roles_decorator_1.Roles)('RIDER'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "requestRide", null);
__decorate([
    (0, common_1.Patch)(':id/status'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)('ADMIN'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "transitionRide", null);
__decorate([
    (0, common_1.Patch)(':id/accept'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)('DRIVER'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "acceptRide", null);
__decorate([
    (0, common_1.Patch)(':id/arrive'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)('DRIVER'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "arriveAtPickup", null);
__decorate([
    (0, common_1.Patch)(':id/start'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)('DRIVER'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "startRide", null);
__decorate([
    (0, common_1.Patch)(':id/complete'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)('DRIVER'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "completeRide", null);
__decorate([
    (0, common_1.Patch)(':id/cancel'),
    (0, common_1.HttpCode)(common_1.HttpStatus.OK),
    (0, roles_decorator_1.Roles)('RIDER', 'DRIVER', 'ADMIN'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "cancelRide", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, roles_decorator_1.Roles)('RIDER', 'DRIVER', 'ADMIN'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "getRide", null);
__decorate([
    (0, common_1.Get)('rider/:riderId'),
    (0, roles_decorator_1.Roles)('RIDER', 'ADMIN'),
    __param(0, (0, common_1.Param)('riderId')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "getRidesByRider", null);
__decorate([
    (0, common_1.Get)('driver/:driverUserId/active'),
    (0, roles_decorator_1.Roles)('DRIVER', 'ADMIN'),
    __param(0, (0, common_1.Param)('driverUserId')),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], RidesController.prototype, "getActiveRidesByDriver", null);
__decorate([
    (0, common_1.Get)('nearby-drivers'),
    (0, roles_decorator_1.Roles)('RIDER', 'ADMIN'),
    __param(0, (0, common_1.Query)('lat')),
    __param(1, (0, common_1.Query)('lng')),
    __param(2, (0, common_1.Query)('radius')),
    __param(3, (0, common_1.Query)('limit')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", Promise)
], RidesController.prototype, "findNearbyDrivers", null);
exports.RidesController = RidesController = __decorate([
    (0, common_1.Controller)('rides'),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, roles_guard_1.RolesGuard),
    __metadata("design:paramtypes", [rides_service_1.RidesService,
        matching_service_1.MatchingService])
], RidesController);
//# sourceMappingURL=rides.controller.js.map