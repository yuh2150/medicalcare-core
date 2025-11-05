import { Injectable, ConflictException, UnauthorizedException, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument, UserRole } from './schemas/user.schema';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtUtilService } from '../../utils/jwt.service';
import { comparePassword } from '../../utils/hash';
import { AuthResponse, TokenPayload } from './interfaces/auth.interface';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private jwtUtilService: JwtUtilService,
  ) {}

  /**
   * Register a new user
   * @param registerDto - Registration data
   * @returns User data with tokens
   */
  async register(registerDto: RegisterDto): Promise<AuthResponse> {
    const { name, email, password, role = UserRole.CUSTOMER, avatar } = registerDto;

    // Check if user already exists
    const existingUser = await this.userModel.findOne({ email });
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Create new user
    const user = new this.userModel({
      name,
      email,
      password, // Will be hashed by pre-save middleware
      role,
      avatar,
    });

    const savedUser = await user.save();

    // Generate tokens
    const payload: TokenPayload = {
      sub: (savedUser._id as any).toString(),
      email: savedUser.email,
      role: savedUser.role,
      name: savedUser.name,
    };

    const accessToken = this.jwtUtilService.signAccessToken(payload);
    const refreshToken = this.jwtUtilService.signRefreshToken(payload);

    // Save refresh token to database
    savedUser.refreshToken = refreshToken;
    await savedUser.save();

    return {
      accessToken,
      refreshToken,
      user: {
        id: (savedUser._id as any).toString(),
        name: savedUser.name,
        email: savedUser.email,
        role: savedUser.role,
        avatar: savedUser.avatar,
      },
    };
  }

  /**
   * Login user
   * @param loginDto - Login credentials
   * @returns User data with tokens
   */
  async login(loginDto: LoginDto): Promise<AuthResponse> {
    const { email, password } = loginDto;

    // Find user by email
    const user = await this.userModel.findOne({ email }).select('+password');
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Compare password
    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Generate tokens
    const payload: TokenPayload = {
      sub: (user._id as any).toString(),
      email: user.email,
      role: user.role,
      name: user.name,
    };

    const accessToken = this.jwtUtilService.signAccessToken(payload);
    const refreshToken = this.jwtUtilService.signRefreshToken(payload);

    // Save refresh token to database
    user.refreshToken = refreshToken;
    await user.save();

    return {
      accessToken,
      refreshToken,
      user: {
        id: (user._id as any).toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
      },
    };
  }

  /**
   * Refresh access token
   * @param refreshToken - Refresh token
   * @returns New access token
   */
  async refreshToken(refreshToken: string): Promise<{ accessToken: string }> {
    try {
      // Verify refresh token
      const payload = this.jwtUtilService.verifyRefreshToken(refreshToken);
      
      // Find user and check if refresh token matches
      const user = await this.userModel.findById(payload.sub);
      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      // Verify refresh token matches stored token
      if (!user.refreshToken || user.refreshToken !== refreshToken) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      // Generate new access token
      const newPayload: TokenPayload = {
        sub: (user._id as any).toString(),
        email: user.email,
        role: user.role,
        name: user.name,
      };

      const accessToken = this.jwtUtilService.signAccessToken(newPayload);

      return { accessToken };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  /**
   * Logout user
   * @param userId - User ID
   */
  async logout(userId: string): Promise<{ message: string }> {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.userModel.findByIdAndUpdate(userId, {
      $unset: { refreshToken: 1 },
    });

    return { message: 'Logged out successfully' };
  }

  /**
   * Get user by ID
   * @param userId - User ID
   * @returns User data
   */
  async getUserById(userId: string): Promise<UserDocument> {
    const user = await this.userModel.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  /**
   * Validate user for JWT strategy
   * @param payload - Token payload
   * @returns User data
   */
  async validateUser(payload: TokenPayload): Promise<UserDocument> {
    const user = await this.userModel.findById(payload.sub);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return user;
  }
}
