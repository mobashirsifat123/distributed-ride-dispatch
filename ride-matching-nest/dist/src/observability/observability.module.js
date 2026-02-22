"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ObservabilityModule = void 0;
const common_1 = require("@nestjs/common");
const nestjs_cls_1 = require("nestjs-cls");
const correlation_middleware_1 = require("./correlation.middleware");
const structured_logger_service_1 = require("./structured-logger.service");
const metrics_service_1 = require("./metrics.service");
const metrics_controller_1 = require("./metrics.controller");
let ObservabilityModule = class ObservabilityModule {
    configure(consumer) {
        consumer.apply(correlation_middleware_1.CorrelationMiddleware).forRoutes('*');
    }
};
exports.ObservabilityModule = ObservabilityModule;
exports.ObservabilityModule = ObservabilityModule = __decorate([
    (0, common_1.Global)(),
    (0, common_1.Module)({
        imports: [
            nestjs_cls_1.ClsModule.forRoot({
                global: true,
                middleware: {
                    mount: true,
                },
            }),
        ],
        controllers: [metrics_controller_1.MetricsController],
        providers: [structured_logger_service_1.StructuredLoggerService, metrics_service_1.MetricsService],
        exports: [structured_logger_service_1.StructuredLoggerService, metrics_service_1.MetricsService],
    })
], ObservabilityModule);
//# sourceMappingURL=observability.module.js.map