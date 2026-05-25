import {
  Controller,
  Get,
  Logger,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiOkResponse,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { CustomerMeResponseDto } from './dto';

@ApiTags('Customers')
@Controller('api/customers')
export class CustomersController {
  private readonly logger = new Logger(CustomersController.name);

  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get current customer profile' })
  @ApiOkResponse({ type: CustomerMeResponseDto, description: 'Current customer retrieved successfully' })
  async getMe(@GetUser('id') userId: string): Promise<CustomerMeResponseDto> {
    this.logger.log(`Getting current customer profile: ${userId}`);
    const user = await this.usersService.findById(userId);

    return {
      customerId: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
    };
  }
}