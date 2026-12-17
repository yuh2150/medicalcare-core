import { randomUUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { SignOptions } from 'jsonwebtoken';

/**
 * Production-ready JWT utility service
 * Handles JWT token creation, verification with proper error handling and logging
 */

// JWT configuration constants
const DEFAULT_ACCESS_TOKEN_EXPIRES_IN = '15m'; // Short-lived access tokens
const DEFAULT_REFRESH_TOKEN_EXPIRES_IN = '7d'; // Long-lived refresh tokens
const FORBIDDEN_SECRETS = [
  'default_secret',
  'default_refresh_secret',
  'secret',
  'jwt_secret',
  'replace_with_a_unique_32_character_minimum_secret',
  'replace_with_a_different_unique_32_character_minimum_secret',
];

function isWeakSecret(secret: string): boolean {
  const lower = secret.toLowerCase();
  return (
    FORBIDDEN_SECRETS.includes(lower) ||
    lower.startsWith('replace_with_') ||
    lower.startsWith('change_me')
  );
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  name: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class JwtUtilService {
  private readonly logger = new Logger(JwtUtilService.name);

  constructor(private readonly configService: ConfigService) {
    // Validate JWT configuration on service initialization
    this.validateJwtConfiguration();
  }

  /**
   * Sign access token with payload
   * @param payload - Token payload data
   * @returns Signed JWT access token
   * @throws Error if configuration is invalid or signing fails
   */
  signAccessToken(payload: JwtPayload): string {
    try {
      const secret = this.getAccessSecret();
      const expiresIn =
        this.configService.get<string>('JWT_ACCESS_EXPIRES_IN') ||
        DEFAULT_ACCESS_TOKEN_EXPIRES_IN;

      const token = jwt.sign({ ...payload }, secret, {
        expiresIn: expiresIn as SignOptions['expiresIn'],
        issuer: 'medicalcare-api',
        audience: 'medicalcare-client',
      });

      this.logger.debug(`Access token signed for user: ${payload.sub}`);
      return token;
    } catch (error: unknown) {
      const message = this.getErrorMessage(error);
      this.logger.error(`Access token signing failed: ${message}`);
      throw new Error(`Failed to sign access token: ${message}`);
    }
  }

  /**
   * Sign refresh token with payload
   * @param payload - Token payload data
   * @returns Signed JWT refresh token
   * @throws Error if configuration is invalid or signing fails
   */
  signRefreshToken(payload: JwtPayload): string {
    try {
      const secret = this.getRefreshSecret();
      const expiresIn =
        this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ||
        DEFAULT_REFRESH_TOKEN_EXPIRES_IN;

      const token = jwt.sign(
        { sub: payload.sub, email: payload.email, tokenUse: 'refresh' },
        secret,
        {
          expiresIn: expiresIn as SignOptions['expiresIn'],
          jwtid: randomUUID(),
          issuer: 'medicalcare-api',
          audience: 'medicalcare-client',
        },
      );

      this.logger.debug(`Refresh token signed for user: ${payload.sub}`);
      return token;
    } catch (error: unknown) {
      const message = this.getErrorMessage(error);
      this.logger.error(`Refresh token signing failed: ${message}`);
      throw new Error(`Failed to sign refresh token: ${message}`);
    }
  }

  /**
   * Verify and decode access token
   * @param token - JWT access token to verify
   * @returns Decoded token payload
   * @throws Error if token is invalid or verification fails
   */
  verifyAccessToken(token: string): JwtPayload {
    try {
      if (!token || typeof token !== 'string') {
        throw new Error('Token must be a non-empty string');
      }

      const secret = this.getAccessSecret();
      const decoded = jwt.verify(token, secret, {
        issuer: 'medicalcare-api',
        audience: 'medicalcare-client',
      }) as JwtPayload;

      this.logger.debug(`Access token verified for user: ${decoded.sub}`);
      return decoded;
    } catch (error: unknown) {
      const message = this.getErrorMessage(error);
      this.logger.warn(`Access token verification failed: ${message}`);

      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Access token has expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid access token');
      }

      throw new Error(`Access token verification failed: ${message}`);
    }
  }

  /**
   * Verify and decode refresh token
   * @param token - JWT refresh token to verify
   * @returns Decoded token payload
   * @throws Error if token is invalid or verification fails
   */
  verifyRefreshToken(token: string): Partial<JwtPayload> {
    try {
      if (!token || typeof token !== 'string') {
        throw new Error('Token must be a non-empty string');
      }

      const secret = this.getRefreshSecret();
      const decoded = jwt.verify(token, secret, {
        issuer: 'medicalcare-api',
        audience: 'medicalcare-client',
      }) as Partial<JwtPayload>;

      this.logger.debug(`Refresh token verified for user: ${decoded.sub}`);
      return decoded;
    } catch (error: unknown) {
      const message = this.getErrorMessage(error);
      this.logger.warn(`Refresh token verification failed: ${message}`);

      if (error instanceof jwt.TokenExpiredError) {
        throw new Error('Refresh token has expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new Error('Invalid refresh token');
      }

      throw new Error(`Refresh token verification failed: ${message}`);
    }
  }

  /**
   * Decode token without verification (for debugging purposes)
   * @param token - JWT token to decode
   * @returns Decoded token payload or null if invalid
   */
  decodeToken(token: string): JwtPayload | null {
    try {
      return jwt.decode(token) as JwtPayload;
    } catch (error: unknown) {
      this.logger.warn(`Token decode failed: ${this.getErrorMessage(error)}`);
      return null;
    }
  }

  /**
   * Get access token secret with validation
   * @private
   * @returns Access token secret
   * @throws Error if secret is not configured or insecure
   */
  private getAccessSecret(): string {
    const secret = this.configService.get<string>('JWT_ACCESS_SECRET');

    if (!secret) {
      throw new Error('JWT_ACCESS_SECRET must be set in environment variables');
    }

    if (isWeakSecret(secret)) {
      throw new Error('JWT_ACCESS_SECRET must not use default or weak values');
    }

    if (secret.length < 32) {
      throw new Error('JWT_ACCESS_SECRET must be at least 32 characters long');
    }

    return secret;
  }

  /**
   * Get refresh token secret with validation
   * @private
   * @returns Refresh token secret
   * @throws Error if secret is not configured or insecure
   */
  private getRefreshSecret(): string {
    const secret = this.configService.get<string>('JWT_REFRESH_SECRET');

    if (!secret) {
      throw new Error(
        'JWT_REFRESH_SECRET must be set in environment variables',
      );
    }

    if (isWeakSecret(secret)) {
      throw new Error('JWT_REFRESH_SECRET must not use default or weak values');
    }

    if (secret.length < 32) {
      throw new Error('JWT_REFRESH_SECRET must be at least 32 characters long');
    }

    return secret;
  }

  /**
   * Validate JWT configuration on service startup
   * @private
   * @throws Error if configuration is invalid
   */
  private validateJwtConfiguration(): void {
    try {
      this.getAccessSecret();
      this.getRefreshSecret();

      // Validate that access and refresh secrets are different
      const accessSecret = this.configService.get<string>('JWT_ACCESS_SECRET');
      const refreshSecret =
        this.configService.get<string>('JWT_REFRESH_SECRET');

      if (accessSecret === refreshSecret) {
        throw new Error(
          'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different',
        );
      }

      this.logger.log('JWT configuration validated successfully');
    } catch (error: unknown) {
      this.logger.error(
        `JWT configuration validation failed: ${this.getErrorMessage(error)}`,
      );
      throw error;
    }
  }

  private getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
  }
}
