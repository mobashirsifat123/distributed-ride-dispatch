import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { env } from '../../config/env.validation';

export interface JwtPayload {
    sub: string;
    role?: 'RIDER' | 'DRIVER' | 'ADMIN';
    driverId?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor() {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: env().JWT_SECRET,
        });
    }

    async validate(payload: JwtPayload) {
        if (!payload.sub) {
            throw new UnauthorizedException('Invalid JWT payload (missing sub)');
        }

        // Return whatever is in the JWT body.
        // It's attached to the Request object as `req.user`.
        return {
            sub: payload.sub,
            role: payload.role || 'RIDER', // Default to RIDER if no role
            driverId: payload.driverId,
        };
    }
}
