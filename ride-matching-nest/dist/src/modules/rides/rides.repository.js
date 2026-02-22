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
exports.RidesRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
const client_1 = require("@prisma/client");
let RidesRepository = class RidesRepository {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findByIdempotencyKey(key) {
        const ride = await this.prisma.ride.findUnique({
            where: { idempotencyKey: key },
        });
        return ride;
    }
    async findActiveByRider(riderId) {
        const ride = await this.prisma.ride.findFirst({
            where: {
                riderId,
                status: { notIn: [client_1.RideStatus.COMPLETED, client_1.RideStatus.CANCELLED] },
            },
        });
        return ride;
    }
    async findMatchedRide(riderId, driverUserId) {
        const ride = await this.prisma.ride.findFirst({
            where: {
                riderId,
                driverId: driverUserId,
                status: client_1.RideStatus.MATCHED,
            },
            orderBy: { createdAt: 'desc' },
        });
        return ride;
    }
    async createPendingRide(riderId, idempotencyKey) {
        const ride = await this.prisma.ride.create({
            data: {
                riderId,
                status: client_1.RideStatus.REQUESTED,
                idempotencyKey: idempotencyKey ?? null,
            },
        });
        return ride;
    }
    async findById(rideId) {
        const ride = await this.prisma.ride.findUnique({ where: { id: rideId } });
        return ride;
    }
    async findByRider(riderId) {
        const rides = await this.prisma.ride.findMany({
            where: { riderId },
            orderBy: { createdAt: 'desc' },
        });
        return rides;
    }
    async findActiveByDriver(driverUserId) {
        const rides = await this.prisma.ride.findMany({
            where: {
                driverId: driverUserId,
                status: { notIn: [client_1.RideStatus.COMPLETED, client_1.RideStatus.CANCELLED] },
            },
            orderBy: { createdAt: 'desc' },
        });
        return rides;
    }
    async transitionStatus(rideId, fromStatus, toStatus, timestampField, driverUserId) {
        return this.prisma.$transaction(async (tx) => {
            const result = await tx.ride.updateMany({
                where: { id: rideId, status: fromStatus },
                data: {
                    status: toStatus,
                    [timestampField]: new Date(),
                },
            });
            if ((toStatus === client_1.RideStatus.COMPLETED || toStatus === client_1.RideStatus.CANCELLED) &&
                driverUserId) {
                await tx.driver.updateMany({
                    where: { userId: driverUserId, isAvailable: false },
                    data: { isAvailable: true },
                });
            }
            return result.count;
        });
    }
};
exports.RidesRepository = RidesRepository;
exports.RidesRepository = RidesRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], RidesRepository);
//# sourceMappingURL=rides.repository.js.map