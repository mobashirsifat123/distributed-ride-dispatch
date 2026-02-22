import { Body, Controller, Post } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export class LoginDto {
    sub: string;
    role?: 'RIDER' | 'DRIVER' | 'ADMIN';
    driverId?: string;
}

@Controller('auth')
export class AuthController {
    constructor(private readonly jwtService: JwtService) { }

    @Post('login')
    login(@Body() body: LoginDto) {
        try {
            console.log('--- ENTERED LOGIN HANDLER ---');
            console.log('Body:', body);

            const payload = {
                sub: body.sub,
                role: body.role || 'RIDER',
                ...(body.driverId ? { driverId: body.driverId } : {}),
            };

            const token = this.jwtService.sign(payload);
            console.log('--- GENERATED TOKEN ---');

            return {
                access_token: token,
            };
        } catch (error) {
            console.error('Failed to sign JWT:', error);
            throw error;
        }
    }
}
