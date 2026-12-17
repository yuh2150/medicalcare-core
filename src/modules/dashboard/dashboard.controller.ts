import {
  BadRequestException,
  Controller,
  Get,
  Logger,
  Query,
  UseGuards,
  DefaultValuePipe,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import {
  DashboardActivityResponseDto,
  DashboardChartResponseDto,
  DashboardStatsResponseDto,
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';

@ApiTags('Dashboard')
@ApiBearerAuth('JWT-auth')
@Controller('dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class DashboardController {
  private readonly logger = new Logger(DashboardController.name);

  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @ApiOperation({ summary: 'Get dashboard statistics' })
  @ApiOkResponse({ type: DashboardStatsResponseDto })
  async getStats(): Promise<DashboardStatsResponseDto> {
    this.logger.log('Requesting dashboard stats');
    return this.dashboardService.getStats();
  }

  @Get('chart')
  @ApiOperation({ summary: 'Get dashboard chart data (last 7 days)' })
  @ApiOkResponse({ type: DashboardChartResponseDto })
  async getChart(): Promise<DashboardChartResponseDto> {
    this.logger.log('Requesting dashboard chart');
    return this.dashboardService.getChart();
  }

  @Get('activities')
  @ApiOperation({ summary: 'Get recent dashboard activities' })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Max number of activities',
    example: 10,
  })
  @ApiOkResponse({ type: [DashboardActivityResponseDto] })
  async getActivities(
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ): Promise<DashboardActivityResponseDto[]> {
    if (limit < 1 || limit > 100) {
      throw new BadRequestException('limit must be between 1 and 100');
    }
    this.logger.log(`Requesting dashboard activities (limit=${limit})`);
    return this.dashboardService.getActivities(limit);
  }
}
