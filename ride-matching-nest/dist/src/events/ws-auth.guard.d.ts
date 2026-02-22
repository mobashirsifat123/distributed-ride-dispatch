import { CanActivate, ExecutionContext } from '@nestjs/common';
export interface WsUser {
    sub: string;
    role: 'RIDER' | 'DRIVER' | 'ADMIN';
    driverId?: string;
}
export declare class WsAuthGuard implements CanActivate {
    private readonly logger;
    private readonly jwtSecret;
    canActivate(context: ExecutionContext): boolean;
    private extractToken;
    private disconnect;
}
