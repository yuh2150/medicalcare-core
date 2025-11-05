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
   * @throws Error if JWT_ACCESS_SECRET is not configured
   */
  signAccessToken(payload: any): string {
    const secret = this.configService.get<string>('JWT_ACCESS_SECRET');
    if (!secret || secret === 'default_secret') {
      throw new Error('JWT_ACCESS_SECRET must be set in environment variables');
    }
    return jwt.sign(payload, secret, {
      expiresIn: this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') || '1h',
    } as jwt.SignOptions);
  }

  /**
   * Sign refresh token
   * @param payload - Token payload
   * @returns Refresh token
   * @throws Error if JWT_REFRESH_SECRET is not configured
   */
  signRefreshToken(payload: any): string {
    const secret = this.configService.get<string>('JWT_REFRESH_SECRET');
    if (!secret || secret === 'default_refresh_secret') {
      throw new Error('JWT_REFRESH_SECRET must be set in environment variables');
    }
    return jwt.sign(payload, secret, {
      expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') || '7d',
    } as jwt.SignOptions);
  }

  /**
   * Verify access token
   * @param token - JWT token
   * @returns Decoded payload
   * @throws Error if token is invalid or secret is not configured
   */
  verifyAccessToken(token: string): any {
    const secret = this.configService.get<string>('JWT_ACCESS_SECRET');
    if (!secret || secret === 'default_secret') {
      throw new Error('JWT_ACCESS_SECRET must be set in environment variables');
    }
    return jwt.verify(token, secret);
  }

  /**
   * Verify refresh token
   * @param token - JWT token
   * @returns Decoded payload
   * @throws Error if token is invalid or secret is not configured
   */
  verifyRefreshToken(token: string): any {
    const secret = this.configService.get<string>('JWT_REFRESH_SECRET');
    if (!secret || secret === 'default_refresh_secret') {
      throw new Error('JWT_REFRESH_SECRET must be set in environment variables');
    }
    return jwt.verify(token, secret);
  }
}
