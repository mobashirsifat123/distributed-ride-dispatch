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
exports.CorrelationMiddleware = void 0;
const common_1 = require("@nestjs/common");
const nestjs_cls_1 = require("nestjs-cls");
const crypto_1 = require("crypto");
const metrics_service_1 = require("./metrics.service");
let CorrelationMiddleware = class CorrelationMiddleware {
    cls;
    metrics;
    constructor(cls, metrics) {
        this.cls = cls;
        this.metrics = metrics;
    }
    use(req, res, next) {
        const requestId = req.headers['x-request-id'] || (0, crypto_1.randomUUID)();
        const injectFailure = req.headers['x-inject-failure'];
        res.setHeader('x-request-id', requestId);
        this.cls.runWith({ requestId, injectFailure }, () => {
            const startTime = process.hrtime.bigint();
            res.on('finish', () => {
                const durationMs = Number(process.hrtime.bigint() - startTime) / 1_000_000;
                const route = req.route?.path || req.path || 'unknown';
                this.metrics.observeHttpDuration(req.method, route, res.statusCode, durationMs / 1000);
            });
            next();
        });
    }
};
exports.CorrelationMiddleware = CorrelationMiddleware;
exports.CorrelationMiddleware = CorrelationMiddleware = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [nestjs_cls_1.ClsService,
        metrics_service_1.MetricsService])
], CorrelationMiddleware);
//# sourceMappingURL=correlation.middleware.js.map