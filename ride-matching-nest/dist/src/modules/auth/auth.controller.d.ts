import { JwtService } from '@nestjs/jwt';
export declare class LoginDto {
    sub: string;
    role?: 'RIDER' | 'DRIVER' | 'ADMIN';
    driverId?: string;
}
export declare class AuthController {
    private readonly jwtService;
    constructor(jwtService: JwtService);
    login(body: LoginDto): {
        access_token: string;
    };
}
