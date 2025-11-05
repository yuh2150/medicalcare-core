import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';
import { TokenPayload } from '../interfaces/auth.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private authService: AuthService,
  ) {
    const secret = configService.get<string>('JWT_ACCESS_SECRET');
    if (!secret || secret === 'default_secret') {
      throw new Error('JWT_ACCESS_SECRET must be set in environment variables');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  /**
   * Validate JWT payload and verify user exists in database
   * @param payload - Decoded JWT token payload
   * @returns User object to attach to request
   * @throws UnauthorizedException if user not found or invalid
   */
  async validate(payload: TokenPayload) {
    // Validate user exists in database
    const user = await this.authService.validateUser(payload);
    
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    // Return user data for request object
    return {
      id: (user._id as any).toString(),
      email: user.email,
      role: user.role,
      name: user.name,
    };
  }
}
