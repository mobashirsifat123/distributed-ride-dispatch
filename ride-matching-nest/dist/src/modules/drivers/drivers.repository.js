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
Object.defineProperty(exports, "__esModule", { value: true });
exports.DriversRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
let DriversRepository = class DriversRepository {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async create(data) {
        const driver = await this.prisma.driver.create({
            data: {
                userId: data.userId,
                vehicleDetails: data.vehicleDetails,
                isAvailable: true,
            },
        });
        await this.prisma.$executeRaw `
      UPDATE "Driver"
      SET location = ST_SetSRID(ST_MakePoint(${data.longitude}, ${data.latitude}), 4326)::geography
      WHERE id = ${driver.id}
    `;
        return { ...driver, latitude: data.latitude, longitude: data.longitude };
    }
    async findAll() {
        return this.prisma.$queryRaw `
      SELECT
        d.id, d."userId", d."vehicleDetails", d."isAvailable", d."lastPing",
        ST_Y(d.location::geometry) AS latitude,
        ST_X(d.location::geometry) AS longitude
      FROM "Driver" d
      ORDER BY d."lastPing" DESC
    `;
    }
    async findAvailable() {
        return this.prisma.$queryRaw `
      SELECT
        d.id, d."userId", d."vehicleDetails", d."isAvailable", d."lastPing",
        ST_Y(d.location::geometry) AS latitude,
        ST_X(d.location::geometry) AS longitude
      FROM "Driver" d
      WHERE d."isAvailable" = true AND d.location IS NOT NULL
      ORDER BY d."lastPing" DESC
    `;
    }
    async count(id) {
        return this.prisma.driver.count({ where: { id } });
    }
    async updateAvailability(id, isAvailable) {
        return this.prisma.driver.update({
            where: { id },
            data: { isAvailable },
        });
    }
    async updateLocation(id, lat, lng) {
        return this.prisma.$executeRaw `
      UPDATE "Driver"
      SET location  = ST_SetSRID(ST_MakePoint(${lng}, ${lat}), 4326)::geography,
          "lastPing" = NOW()
      WHERE id = ${id}
    `;
    }
};
exports.DriversRepository = DriversRepository;
exports.DriversRepository = DriversRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], DriversRepository);
//# sourceMappingURL=drivers.repository.js.map