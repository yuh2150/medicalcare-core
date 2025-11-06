import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from '../auth.service';
import { ITokenPayload } from '../interfaces/auth.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly logger = new Logger(JwtStrategy.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly authService: AuthService,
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
  async validate(payload: ITokenPayload) {
    try {
      // Validate user exists in database
      const user = await this.authService.validateUser(payload);
      
      if (!user) {
        this.logger.warn(`JWT validation failed - user not found: ${payload.sub}`);
        throw new UnauthorizedException('User not found');
      }

      // Return user data for request object
      return {
        id: (user._id as any).toString(),
        email: user.email,
        phone: user.phone,
        role: user.role,
        status: user.status,
        name: user.name,
      };
    } catch (error) {
      this.logger.error(`JWT validation error: ${error.message}`);
      throw new UnauthorizedException('Invalid token');
    }
  }
}
