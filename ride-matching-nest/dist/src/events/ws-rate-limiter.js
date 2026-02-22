"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WsRateLimiter = void 0;
const common_1 = require("@nestjs/common");
let WsRateLimiter = class WsRateLimiter {
    limits = new Map();
    WINDOW_MS = 60_000;
    MAX_PINGS = 60;
    check(key) {
        const now = Date.now();
        const timestamps = this.limits.get(key) || [];
        const windowStart = now - this.WINDOW_MS;
        const validTimestamps = timestamps.filter(t => t > windowStart);
        if (validTimestamps.length >= this.MAX_PINGS) {
            this.limits.set(key, validTimestamps);
            return false;
        }
        validTimestamps.push(now);
        this.limits.set(key, validTimestamps);
        return true;
    }
    cleanup() {
    }
};
exports.WsRateLimiter = WsRateLimiter;
exports.WsRateLimiter = WsRateLimiter = __decorate([
    (0, common_1.Injectable)()
], WsRateLimiter);
//# sourceMappingURL=ws-rate-limiter.js.map