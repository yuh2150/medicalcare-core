import { ApiPageResponse } from '../../common/openapi';
import { dateOnly } from '../../common/utils/booking-time';
import { Query } from '@nestjs/common';
import { CollectionQueryDto } from '../../common/dto/collection-query.dto';
import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
  ValidationPipe,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import { PlansService } from './plans.service';
import { CreatePlanDto, UpdatePlanDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ObjectIdValidationPipe } from '../../common/pipes/object-id-validation.pipe';

@ApiTags('Plans')
@Controller('plans')
@ApiBearerAuth('JWT-auth')
export class PlansController {
  private readonly logger = new Logger(PlansController.name);

  constructor(private readonly plansService: PlansService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new plan' })
  @ApiBody({ type: CreatePlanDto })
  @ApiResponse({ status: 201, description: 'Plan created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  async create(@Body(ValidationPipe) createDto: CreatePlanDto) {
    this.logger.log('Creating plan');
    return this.plansService.create(createDto);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get all plans' })
  @ApiPageResponse()
  async findAll(@Query() query: CollectionQueryDto) {
    return this.plansService.findPage(query);
  }

  @Get('doctor/me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DOCTOR)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get plans for the authenticated doctor' })
  @ApiPageResponse()
  async findMyPlans(
    @GetUser() user: AuthenticatedUser,
    @Query() query: CollectionQueryDto,
  ) {
    return this.plansService.findByDoctorEmail(user.email, query);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get plan by ID' })
  @ApiParam({ name: 'id', description: 'Plan ID' })
  @ApiResponse({ status: 200, description: 'Plan retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  async findById(@Param('id', ObjectIdValidationPipe) id: string) {
    this.logger.log(`Getting plan by ID: ${id}`);
    return this.plansService.findById(id);
  }

  @Get('doctor/:doctorId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get plans by doctor ID' })
  @ApiParam({ name: 'doctorId', description: 'Doctor ID' })
  @ApiPageResponse()
  async findByDoctorId(
    @Param('doctorId', ObjectIdValidationPipe) doctorId: string,
    @Query() query: CollectionQueryDto,
  ) {
    query.doctorId = doctorId;
    return this.plansService.findPage(query);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update plan by ID' })
  @ApiParam({ name: 'id', description: 'Plan ID' })
  @ApiBody({ type: UpdatePlanDto })
  @ApiResponse({ status: 200, description: 'Plan updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  async update(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body(ValidationPipe) updateDto: UpdatePlanDto,
  ) {
    this.logger.log(`Updating plan: ${id}`);
    return this.plansService.update(id, updateDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete plan by ID' })
  @ApiParam({ name: 'id', description: 'Plan ID' })
  @ApiResponse({ status: 204, description: 'Plan deleted successfully' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  async delete(@Param('id', ObjectIdValidationPipe) id: string) {
    this.logger.log(`Deleting plan: ${id}`);
    await this.plansService.delete(id);
  }

  @Get('stats/count')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get total count of plans' })
  @ApiResponse({ status: 200, description: 'Count retrieved successfully' })
  async getCount() {
    this.logger.log('Getting plans count');
    const count = await this.plansService.count();
    return { count };
  }

  @Get(':id/available')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get available time slots for a plan' })
  @ApiParam({ name: 'id', description: 'Plan ID' })
  @ApiResponse({
    status: 200,
    description: 'Available time slots retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  async getAvailableTimeSlots(@Param('id', ObjectIdValidationPipe) id: string) {
    this.logger.log(`Getting available time slots for plan: ${id}`);
    const availableSlots = await this.plansService.getAvailableTimeSlots(id);
    return { availableSlots };
  }

  @Get('user/:userId/bookings')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get all bookings for a user' })
  @ApiParam({ name: 'userId', description: 'User ID' })
  @ApiPageResponse()
  async getUserBookings(
    @Param('userId', ObjectIdValidationPipe) userId: string,
    @GetUser() user: AuthenticatedUser,
    @Query() query: CollectionQueryDto,
  ) {
    if (user.role !== UserRole.ADMIN && user.id !== userId) {
      throw new ForbiddenException('You can only view your own bookings');
    }
    return this.plansService.getUserBookings(userId, query);
  }

  @Get('date/:date')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get plans by date' })
  @ApiParam({
    name: 'date',
    description: 'Date in YYYY-MM-DD format',
    example: '2025-11-15',
  })
  @ApiPageResponse()
  async findByDate(
    @Param('date') date: string,
    @Query() query: CollectionQueryDto,
  ) {
    query.date = dateOnly(date);
    return this.plansService.findPage(query);
  }

  @Get('date/:date/doctor/:doctorId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get plan by date and doctor' })
  @ApiParam({
    name: 'date',
    description: 'Date in YYYY-MM-DD format',
    example: '2025-11-15',
  })
  @ApiParam({ name: 'doctorId', description: 'Doctor ID' })
  @ApiResponse({ status: 200, description: 'Plan retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  async findByDateAndDoctor(
    @Param('date') date: string,
    @Param('doctorId', ObjectIdValidationPipe) doctorId: string,
  ) {
    this.logger.log(`Getting plan for date ${date} and doctor ${doctorId}`);
    const plan = await this.plansService.findByDateAndDoctor(date, doctorId);
    if (!plan) {
      throw new NotFoundException(
        'Plan not found for the specified date and doctor',
      );
    }
    return plan;
  }
}
