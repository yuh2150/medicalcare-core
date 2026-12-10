import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({
    description: 'User email address',
    example: 'user@example.com',
    format: 'email',
  })
  @IsEmail({}, { message: 'Please provide a valid email' })
  email: string;

  @ApiProperty({
    description: 'User password',
    example: 'password123',
    // minLength: 12,
  })
  @IsString({ message: 'Password must be a string' })
  // @MinLength(6, { message: 'Password must be at least 12 characters long' })
  password: string;
}
