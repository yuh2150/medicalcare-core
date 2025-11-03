import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class JwtUtilService {
  constructor(private configService: ConfigService) {}

  /**
   * Sign access token
   * @param payload - Token payload
   * @returns Access token
   */
  signAccessToken(payload: any): string {
    return jwt.sign(payload, this.configService.get<string>('JWT_ACCESS_SECRET') || 'default_secret', {
      expiresIn: this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '1h',
    } as jwt.SignOptions);
  }

  /**
   * Sign refresh token
   * @param payload - Token payload
   * @returns Refresh token
   */
  signRefreshToken(payload: any): string {
    return jwt.sign(payload, this.configService.get<string>('JWT_REFRESH_SECRET') || 'default_refresh_secret', {
      expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d',
    } as jwt.SignOptions);
  }

  /**
   * Verify access token
   * @param token - JWT token
   * @returns Decoded payload
   */
  verifyAccessToken(token: string): any {
    return jwt.verify(token, this.configService.get<string>('JWT_ACCESS_SECRET') || 'default_secret');
  }

  /**
   * Verify refresh token
   * @param token - JWT token
   * @returns Decoded payload
   */
  verifyRefreshToken(token: string): any {
    return jwt.verify(token, this.configService.get<string>('JWT_REFRESH_SECRET') || 'default_refresh_secret');
  }
}
