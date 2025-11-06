import { Injectable, ConflictException, UnauthorizedException, NotFoundException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument, UserRole } from './schemas/user.schema';
import { RegisterDto, LoginDto } from './dto';
import { JwtUtilService } from '../../utils/jwt.service';
import { comparePassword } from '../../utils/hash';
import { IAuthResponse, ITokenPayload } from './interfaces/auth.interface';
import { UserStatus } from '../../enums/user-status.enum';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly jwtUtilService: JwtUtilService,
  ) {}

  /**
   * Register a new user
   * @param registerDto - Registration data
   * @returns User data with tokens
   */
  async register(registerDto: RegisterDto): Promise<IAuthResponse> {
    try {
      const { name, email, phone, password, role = UserRole.CUSTOMER, status = UserStatus.ACTIVE, avatar } = registerDto;

      // Check if user already exists by email
      const existingUser = await this.userModel.findOne({ email }).lean();
      if (existingUser) {
        this.logger.warn(`Registration attempt with existing email: ${email}`);
        throw new ConflictException('User with this email already exists');
      }

      // Check if user already exists by phone
      const existingPhoneUser = await this.userModel.findOne({ phone }).lean();
      if (existingPhoneUser) {
        this.logger.warn(`Registration attempt with existing phone: ${phone}`);
        throw new ConflictException('User with this phone number already exists');
      }

      // Create new user
      const user = new this.userModel({
        name: name.trim(),
        email: email.toLowerCase().trim(),
        phone: phone.trim(),
        password,
        role,
        status,
        avatar,
      });

      const savedUser = await user.save();
      this.logger.log(`New user registered: ${savedUser.email}`);

      // Generate tokens
      const payload: ITokenPayload = {
        sub: (savedUser as any)._id.toString(),
        email: savedUser.email,
        role: savedUser.role,
        name: savedUser.name,
      };

      const accessToken = this.jwtUtilService.signAccessToken(payload);
      const refreshToken = this.jwtUtilService.signRefreshToken(payload);

      // Save refresh token to database
      await this.userModel.findByIdAndUpdate((savedUser as any)._id, { refreshToken });

      return {
        accessToken,
        refreshToken,
        user: {
          id: (savedUser as any)._id.toString(),
          name: savedUser.name,
          email: savedUser.email,
          phone: savedUser.phone,
          role: savedUser.role,
          status: savedUser.status,
          avatar: savedUser.avatar,
        },
      };
    } catch (error) {
      this.logger.error(`Registration failed: ${error.message}`);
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
      const user = await this.userModel.findOne({ 
        email: email.toLowerCase().trim() 
      }).select('+password');
      
      if (!user || !(await comparePassword(password, user.password))) {
        this.logger.warn(`Failed login attempt for email: ${email}`);
        throw new UnauthorizedException('Invalid email or password');
      }

      this.logger.log(`User logged in: ${user.email}`);

      // Generate tokens
      const payload: ITokenPayload = {
        sub: (user._id as any).toString(),
        email: user.email,
        role: user.role,
        name: user.name,
      };

      const accessToken = this.jwtUtilService.signAccessToken(payload);
      const refreshToken = this.jwtUtilService.signRefreshToken(payload);

      // Save refresh token to database
      await this.userModel.findByIdAndUpdate(user._id, { refreshToken });

      return {
        accessToken,
        refreshToken,
        user: {
          id: (user._id as any).toString(),
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          status: user.status,
          avatar: user.avatar,
        },
      };
    } catch (error) {
      this.logger.error(`Login failed: ${error.message}`);
      throw error;
    }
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
      const user = await this.userModel.findById(payload.sub).lean();
      if (!user || !user.refreshToken || user.refreshToken !== refreshToken) {
        this.logger.warn(`Invalid refresh token attempt for user: ${payload.sub}`);
        throw new UnauthorizedException('Invalid refresh token');
      }

      // Generate new access token
      const newPayload: ITokenPayload = {
        sub: user._id.toString(),
        email: user.email,
        role: user.role,
        name: user.name,
      };

      const accessToken = this.jwtUtilService.signAccessToken(newPayload);
      this.logger.log(`Token refreshed for user: ${user.email}`);

      return { accessToken };
    } catch (error) {
      this.logger.error(`Token refresh failed: ${error.message}`);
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
    try {
      const result = await this.userModel.findByIdAndUpdate(
        userId,
        { $unset: { refreshToken: 1 } },
        { new: true }
      );

      if (!result) {
        throw new NotFoundException('User not found');
      }

      this.logger.log(`User logged out: ${result.email}`);
      return { message: 'Logged out successfully' };
    } catch (error) {
      this.logger.error(`Logout failed: ${error.message}`);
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
    } catch (error) {
      this.logger.error(`Find user by ID failed: ${error.message}`);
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
      return user;
    } catch (error) {
      this.logger.error(`User validation failed: ${error.message}`);
      return null;
    }
  }
}
