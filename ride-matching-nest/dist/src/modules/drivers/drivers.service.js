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
var DriversService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DriversService = void 0;
const common_1 = require("@nestjs/common");
const drivers_repository_1 = require("./drivers.repository");
function validateCoordinates(lat, lng) {
    if (lat == null || lng == null || typeof lat !== 'number' || typeof lng !== 'number') {
        throw new common_1.BadRequestException('latitude and longitude must be numbers');
    }
    if (!isFinite(lat) || !isFinite(lng)) {
        throw new common_1.BadRequestException('latitude and longitude must be finite numbers');
    }
    if (lat < -90 || lat > 90) {
        throw new common_1.BadRequestException(`latitude must be between -90 and 90, got ${lat}`);
    }
    if (lng < -180 || lng > 180) {
        throw new common_1.BadRequestException(`longitude must be between -180 and 180, got ${lng}`);
    }
}
let DriversService = DriversService_1 = class DriversService {
    repo;
    logger = new common_1.Logger(DriversService_1.name);
    constructor(repo) {
        this.repo = repo;
    }
    async create(data) {
        validateCoordinates(data.latitude, data.longitude);
        const driver = await this.repo.create(data);
        this.logger.log(`Created driver=${driver.id} at (${data.latitude}, ${data.longitude})`);
        return driver;
    }
    async findAll() {
        return this.repo.findAll();
    }
    async findAvailable() {
        return this.repo.findAvailable();
    }
    async updateAvailability(id, isAvailable) {
        const count = await this.repo.count(id);
        if (count === 0)
            throw new common_1.NotFoundException(`Driver ${id} not found`);
        return this.repo.updateAvailability(id, isAvailable);
    }
    async updateLocation(id, lat, lng) {
        validateCoordinates(lat, lng);
        const affected = await this.repo.updateLocation(id, lat, lng);
        if (affected === 0)
            throw new common_1.NotFoundException(`Driver ${id} not found`);
        this.logger.debug(`Location updated: driver=${id} → (${lat}, ${lng})`);
        return { driverId: id, latitude: lat, longitude: lng, lastPing: new Date() };
    }
};
exports.DriversService = DriversService;
exports.DriversService = DriversService = DriversService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [drivers_repository_1.DriversRepository])
], DriversService);
//# sourceMappingURL=drivers.service.js.map