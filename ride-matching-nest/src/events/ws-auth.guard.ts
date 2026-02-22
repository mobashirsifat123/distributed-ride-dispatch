/**
 * WebSocket Auth Guard
 *
 * Verifies JWT token in the handshake `auth` object:
 *   socket.handshake.auth = { token: 'Bearer <jwt>' }
 *
 * Decoded payload is attached to `socket.data.user`.
 * Disconnects socket if token is missing or invalid.
 */
import { CanActivate, ExecutionContext, Injectable, Logger } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import * as jwt from 'jsonwebtoken';
import { Socket } from 'socket.io';

export interface WsUser {
    sub: string;       // userId
    role: 'RIDER' | 'DRIVER' | 'ADMIN';
    driverId?: string; // only present if role is DRIVER
}
import { env } from '../config/env.validation';

@Injectable()
export class WsAuthGuard implements CanActivate {
    private readonly logger = new Logger(WsAuthGuard.name);
    private readonly jwtSecret = env().JWT_SECRET;

    canActivate(context: ExecutionContext): boolean {
        const client: Socket = context.switchToWs().getClient();
        const token = this.extractToken(client);

        if (!token) {
            this.disconnect(client, 'Missing auth token');
            return false;
        }

        try {
            const payload = jwt.verify(token, this.jwtSecret) as any;
            client.data.user = {
                sub: payload.sub,
                role: payload.role || 'RIDER',
                driverId: payload.driverId,
            } as WsUser;

            return true;
        } catch (err) {
            this.disconnect(client, 'Invalid auth token');
            return false;
        }
    }

    private extractToken(client: Socket): string | null {
        const auth = client.handshake.auth;
        if (auth && auth.token) {
            return auth.token.replace('Bearer ', '');
        }
        // Fallback to headers
        const headers = client.handshake.headers;
        if (headers && headers.authorization) {
            return headers.authorization.replace('Bearer ', '');
        }
        return null;
    }

    private disconnect(client: Socket, message: string) {
        this.logger.warn(`Disconnecting ${client.id}: ${message}`);
        client.emit('error', { code: 'UNAUTHORIZED', message });
        client.disconnect();
    }
}
