import { Injectable, NotFoundException, ConflictException, Logger } from '@nestjs/common';
import { UsersRepository } from './repositories/users.repository';
import { CreateUserDto, UpdateUserDto } from './dto';
import { UserDocument } from './schemas/user.schema';
import { UserRole } from '../../enums/user-role.enum';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly usersRepository: UsersRepository) {}

  /**
   * Get all users
   * @returns Array of users
   */
  async findAll(): Promise<UserDocument[]> {
    try {
      this.logger.log('Retrieving all users');
      return this.usersRepository.findAll();
    } catch (error) {
      this.logger.error(`Failed to retrieve users: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get user by ID
   * @param id - User ID
   * @returns User data
   */
  async findById(id: string): Promise<UserDocument> {
    try {
      const user = await this.usersRepository.findById(id);
      if (!user) {
        this.logger.warn(`User not found with ID: ${id}`);
        throw new NotFoundException('User not found');
      }
      return user;
    } catch (error) {
      this.logger.error(`Failed to find user by ID ${id}: ${error.message}`);
      throw error;
    }
  }

  /**
   * Create new user
   * @param createUserDto - User creation data  
   * @returns Created user
   */
  async create(createUserDto: CreateUserDto): Promise<UserDocument> {
    try {
      const { name, email, password, role = UserRole.CUSTOMER, avatar } = createUserDto;

      // Check if user already exists
      const existingUser = await this.usersRepository.findByEmail(email);
      if (existingUser) {
        this.logger.warn(`Attempt to create user with existing email: ${email}`);
        throw new ConflictException('User with this email already exists');
      }

      // Hash password
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(password, saltRounds);

      // Create user
      const userData = {
        name: name.trim(),
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        role,
        avatar: avatar?.trim(),
      };

      const user = await this.usersRepository.create(userData);
      this.logger.log(`New user created: ${user.email}`);
      
      return user;
    } catch (error) {
      this.logger.error(`Failed to create user: ${error.message}`);
      throw error;
    }
  }

  /**
   * Update user
   * @param id - User ID
   * @param updateUserDto - Update data
   * @returns Updated user
   */
  async update(id: string, updateUserDto: UpdateUserDto): Promise<UserDocument> {
    try {
      // Check if user exists
      const existingUser = await this.findById(id);

      // Check email uniqueness if email is being updated
      if (updateUserDto.email && updateUserDto.email !== existingUser.email) {
        const emailExists = await this.usersRepository.findByEmail(updateUserDto.email);
        if (emailExists) {
          this.logger.warn(`Attempt to update user with existing email: ${updateUserDto.email}`);
          throw new ConflictException('Email already exists');
        }
      }

      // Prepare update data
      const updateData: any = { ...updateUserDto };
      
      // Hash password if provided
      if (updateUserDto.password) {
        const saltRounds = 12;
        updateData.password = await bcrypt.hash(updateUserDto.password, saltRounds);
      }

      // Sanitize data
      if (updateData.name) updateData.name = updateData.name.trim();
      if (updateData.email) updateData.email = updateData.email.toLowerCase().trim();
      if (updateData.avatar) updateData.avatar = updateData.avatar.trim();

      const updatedUser = await this.usersRepository.update(id, updateData);
      if (!updatedUser) {
        throw new NotFoundException('User not found');
      }

      this.logger.log(`User updated: ${updatedUser.email}`);
      return updatedUser;
    } catch (error) {
      this.logger.error(`Failed to update user ${id}: ${error.message}`);
      throw error;
    }
  }

  /**
   * Delete user
   * @param id - User ID
   * @returns Deleted user
   */
  async delete(id: string): Promise<UserDocument> {
    try {
      // Check if user exists first
      await this.findById(id);

      const deletedUser = await this.usersRepository.delete(id);
      if (!deletedUser) {
        throw new NotFoundException('User not found');
      }

      this.logger.log(`User deleted: ${deletedUser.email}`);
      return deletedUser;
    } catch (error) {
      this.logger.error(`Failed to delete user ${id}: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get user count
   * @returns Total number of users
   */
  async getCount(): Promise<number> {
    try {
      return this.usersRepository.count();
    } catch (error) {
      this.logger.error(`Failed to get user count: ${error.message}`);
      throw error;
    }
  }
}
