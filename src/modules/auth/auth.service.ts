import { UpdateProfileDto } from './dto/update-profile.dto';
import { findPhoneOwner } from '../users/repositories/phone-owner';
import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  NotFoundException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { RegisterDto, LoginDto } from './dto';
import { JwtUtilService } from '../../utils/jwt.service';
import { comparePassword } from '../../utils/hash';
import {
  hashRefreshToken,
  matchesRefreshToken,
} from '../../utils/refresh-token';
import { IAuthResponse, ITokenPayload } from './interfaces/auth.interface';
import { UserStatus } from '../../enums/user-status.enum';
import { UserRole } from '../../enums/user-role.enum';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly jwtUtilService: JwtUtilService,
  ) {}

  /**
   * Register a new user
   * @param registerDto - Registration data
   * @returns User data with tokens
   */
  async register(registerDto: RegisterDto): Promise<IAuthResponse> {
    try {
      const { name, email, phone, password, avatar } = registerDto;

      // Check if user already exists by email
      const existingUser = await this.userModel.findOne({ email }).lean();
      if (existingUser) {
        this.logger.warn('Registration attempt with an existing email');
        throw new ConflictException('User with this email already exists');
      }

      // Check if user already exists by phone
      const existingPhoneUser = await findPhoneOwner(this.userModel, phone);
      if (existingPhoneUser) {
        this.logger.warn('Registration attempt with an existing phone number');
        throw new ConflictException(
          'User with this phone number already exists',
        );
      }

      // Create new user
      const user = new this.userModel({
        name: name.trim(),
        email: email.toLowerCase().trim(),
        phone: phone.trim(),
        password,
        role: UserRole.CUSTOMER,
        status: UserStatus.ACTIVE,
        avatar,
      });

      const savedUser = await user.save();
      this.logger.log('New user registered');

      // Generate tokens
      const payload: ITokenPayload = {
        sub: savedUser._id.toString(),
        email: savedUser.email,
        role: savedUser.role,
        name: savedUser.name,
      };

      const accessToken = this.jwtUtilService.signAccessToken(payload);
      const refreshToken = this.jwtUtilService.signRefreshToken(payload);

      // Save refresh token to database
      await this.userModel.findByIdAndUpdate(savedUser._id, {
        refreshToken: hashRefreshToken(refreshToken),
      });

      return {
        accessToken,
        refreshToken,
        user: {
          id: savedUser._id.toString(),
          name: savedUser.name,
          email: savedUser.email,
          phone: savedUser.phone,
          role: savedUser.role,
          status: savedUser.status,
          avatar: savedUser.avatar,
        },
      };
    } catch (error: unknown) {
      this.logger.error(`Registration failed: ${this.getErrorMessage(error)}`);
      throw error;
    }
  }

  /**
   * Login user
   * @param loginDto - Login credentials
   * @returns User data with tokens
   */
  async login(loginDto: LoginDto): Promise<IAuthResponse> {
    try {
      const { email, password } = loginDto;

      // Find user by email
      const user = await this.userModel
        .findOne({
          email: email.toLowerCase().trim(),
        })
        .select('+password');

      if (!user || !(await comparePassword(password, user.password))) {
        this.logger.warn('Failed login attempt');
        throw new UnauthorizedException('Invalid email or password');
      }

      if (user.status !== UserStatus.ACTIVE) {
        throw new UnauthorizedException('Account is inactive');
      }

      this.logger.log('User logged in');

      // Generate tokens
      const userId = user._id.toString();
      const payload: ITokenPayload = {
        sub: userId,
        email: user.email,
        role: user.role,
        name: user.name,
      };

      const accessToken = this.jwtUtilService.signAccessToken(payload);
      const refreshToken = this.jwtUtilService.signRefreshToken(payload);

      // Save refresh token to database
      await this.userModel.findByIdAndUpdate(userId, {
        refreshToken: hashRefreshToken(refreshToken),
      });

      return {
        accessToken,
        refreshToken,
        user: {
          id: userId,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          status: user.status,
          avatar: user.avatar,
        },
      };
    } catch (error: unknown) {
      this.logger.error(`Login failed: ${this.getErrorMessage(error)}`);
      throw error;
    }
  }

  /**
   * Refresh access token
   * @param refreshToken - Refresh token
   * @returns New access token
   */
  async refreshToken(
    refreshToken: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    let payload: ReturnType<JwtUtilService['verifyRefreshToken']>;
    try {
      payload = this.jwtUtilService.verifyRefreshToken(refreshToken);
    } catch {
      this.logger.warn('Invalid refresh token attempt');
      throw new UnauthorizedException('Invalid refresh token');
    }
    try {
      // Find user and check if refresh token matches
      const user = await this.userModel
        .findById(payload.sub)
        .select('+refreshToken')
        .lean();
      if (
        !user ||
        user.status !== UserStatus.ACTIVE ||
        !user.refreshToken ||
        !matchesRefreshToken(refreshToken, user.refreshToken)
      ) {
        this.logger.warn('Invalid refresh token attempt');
        throw new UnauthorizedException('Invalid refresh token');
      }

      // Generate new access token
      const userId = user._id.toString();
      const newPayload: ITokenPayload = {
        sub: userId,
        email: user.email,
        role: user.role,
        name: user.name,
      };

      const accessToken = this.jwtUtilService.signAccessToken(newPayload);
      const nextRefreshToken = this.jwtUtilService.signRefreshToken(newPayload);
      const nextRefreshTokenHash = hashRefreshToken(nextRefreshToken);
      const rotationResult = await this.userModel.updateOne(
        { _id: userId, refreshToken: user.refreshToken },
        { $set: { refreshToken: nextRefreshTokenHash } },
      );
      if (rotationResult.modifiedCount !== 1) {
        throw new UnauthorizedException('Invalid refresh token');
      }
      this.logger.log('Token refreshed');

      return { accessToken, refreshToken: nextRefreshToken };
    } catch (error: unknown) {
      this.logger.error(`Token refresh failed: ${this.getErrorMessage(error)}`);
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new ServiceUnavailableException(
        'Authentication service is temporarily unavailable',
      );
    }
  }

  /**
   * Logout user
   * @param userId - User ID
   */
  async logout(userId: string): Promise<{ message: string }> {
    try {
      const result = await this.userModel.findByIdAndUpdate(
        userId,
        { $unset: { refreshToken: 1 } },
        { returnDocument: 'after' },
      );

      if (!result) {
        throw new NotFoundException('User not found');
      }

      this.logger.log('User logged out');
      return { message: 'Logged out successfully' };
    } catch (error: unknown) {
      this.logger.error(`Logout failed: ${this.getErrorMessage(error)}`);
      throw error;
    }
  }

  /**
   * Get user by ID
   * @param userId - User ID
   * @returns User data
   */
  async findById(userId: string): Promise<UserDocument> {
    try {
      const user = await this.userModel.findById(userId);
      if (!user) {
        throw new NotFoundException('User not found');
      }
      return user;
    } catch (error: unknown) {
      this.logger.error(
        `Find user by ID failed: ${this.getErrorMessage(error)}`,
      );
      throw error;
    }
  }

  /**
   * Validate user for JWT strategy
   * @param payload - Token payload
   * @returns User data
   */
  async validateUser(payload: ITokenPayload): Promise<UserDocument | null> {
    try {
      const user = await this.userModel.findById(payload.sub);
      return user?.status === UserStatus.ACTIVE ? user : null;
    } catch (error: unknown) {
      this.logger.error(
        `User validation failed: ${this.getErrorMessage(error)}`,
      );
      return null;
    }
  }

  async updateProfile(userId: string, input: UpdateProfileDto) {
    if (
      input.phone &&
      (await findPhoneOwner(this.userModel, input.phone, userId))
    )
      throw new ConflictException('User with this phone number already exists');
    const user = await this.userModel.findByIdAndUpdate(
      userId,
      { $set: input },
      { returnDocument: 'after', runValidators: true },
    );
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private getErrorMessage(error: unknown): string {
    return error instanceof Error ? error.message : 'Unknown error';
  }
}
