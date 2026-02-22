"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var WsAuthGuard_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WsAuthGuard = void 0;
const common_1 = require("@nestjs/common");
const jwt = __importStar(require("jsonwebtoken"));
const env_validation_1 = require("../config/env.validation");
let WsAuthGuard = WsAuthGuard_1 = class WsAuthGuard {
    logger = new common_1.Logger(WsAuthGuard_1.name);
    jwtSecret = (0, env_validation_1.env)().JWT_SECRET;
    canActivate(context) {
        const client = context.switchToWs().getClient();
        const token = this.extractToken(client);
        if (!token) {
            this.disconnect(client, 'Missing auth token');
            return false;
        }
        try {
            const payload = jwt.verify(token, this.jwtSecret);
            client.data.user = {
                sub: payload.sub,
                role: payload.role || 'RIDER',
                driverId: payload.driverId,
            };
            return true;
        }
        catch (err) {
            this.disconnect(client, 'Invalid auth token');
            return false;
        }
    }
    extractToken(client) {
        const auth = client.handshake.auth;
        if (auth && auth.token) {
            return auth.token.replace('Bearer ', '');
        }
        const headers = client.handshake.headers;
        if (headers && headers.authorization) {
            return headers.authorization.replace('Bearer ', '');
        }
        return null;
    }
    disconnect(client, message) {
        this.logger.warn(`Disconnecting ${client.id}: ${message}`);
        client.emit('error', { code: 'UNAUTHORIZED', message });
        client.disconnect();
    }
};
exports.WsAuthGuard = WsAuthGuard;
exports.WsAuthGuard = WsAuthGuard = WsAuthGuard_1 = __decorate([
    (0, common_1.Injectable)()
], WsAuthGuard);
//# sourceMappingURL=ws-auth.guard.js.map