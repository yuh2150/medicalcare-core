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
import { BookTimeSlotDto } from './dto/book-time-slot.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';

@ApiTags('Plans')
@Controller('api/plans')
@ApiBearerAuth('JWT-auth')
export class PlansController {
  private readonly logger = new Logger(PlansController.name);

  constructor(private readonly plansService: PlansService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.DOCTOR)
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
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all plans' })
  @ApiResponse({ status: 200, description: 'Plans retrieved successfully' })
  async findAll() {
    this.logger.log('Getting all plans');
    return this.plansService.findAll();
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get plan by ID' })
  @ApiParam({ name: 'id', description: 'Plan ID' })
  @ApiResponse({ status: 200, description: 'Plan retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  async findById(@Param('id') id: string) {
    this.logger.log(`Getting plan by ID: ${id}`);
    return this.plansService.findById(id);
  }

  @Get('doctor/:doctorId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get plans by doctor ID' })
  @ApiParam({ name: 'doctorId', description: 'Doctor ID' })
  @ApiResponse({ status: 200, description: 'Doctor plans retrieved successfully' })
  async findByDoctorId(@Param('doctorId') doctorId: string) {
    this.logger.log(`Getting plans for doctor: ${doctorId}`);
    return this.plansService.findByDoctorId(doctorId);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.DOCTOR)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update plan by ID' })
  @ApiParam({ name: 'id', description: 'Plan ID' })
  @ApiBody({ type: UpdatePlanDto })
  @ApiResponse({ status: 200, description: 'Plan updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  async update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateDto: UpdatePlanDto,
  ) {
    this.logger.log(`Updating plan: ${id}`);
    return this.plansService.update(id, updateDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.DOCTOR)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete plan by ID' })
  @ApiParam({ name: 'id', description: 'Plan ID' })
  @ApiResponse({ status: 204, description: 'Plan deleted successfully' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  async delete(@Param('id') id: string) {
    this.logger.log(`Deleting plan: ${id}`);
    await this.plansService.delete(id);
  }

  @Get('stats/count')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get total count of plans' })
  @ApiResponse({ status: 200, description: 'Count retrieved successfully' })
  async getCount() {
    this.logger.log('Getting plans count');
    const count = await this.plansService.count();
    return { count };
  }

  @Post(':id/book')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Book a time slot' })
  @ApiParam({ name: 'id', description: 'Plan ID' })
  @ApiResponse({ status: 200, description: 'Time slot booked successfully' })
  @ApiResponse({ status: 404, description: 'Plan or time slot not found' })
  @ApiResponse({ status: 409, description: 'Time slot already booked' })
  async bookTimeSlot(
    @Param('id') id: string,
    @Body(ValidationPipe) bookDto: BookTimeSlotDto,
  ) {
    this.logger.log(`Booking time slot ${bookDto.timeSlot} in plan ${id} for user ${bookDto.userId}`);
    return this.plansService.bookTimeSlot(id, bookDto.timeSlot, bookDto.userId);
  }

  @Post(':id/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel a booked time slot' })
  @ApiParam({ name: 'id', description: 'Plan ID' })
  @ApiResponse({ status: 200, description: 'Booking canceled successfully' })
  @ApiResponse({ status: 404, description: 'Plan or time slot not found' })
  @ApiResponse({ status: 400, description: 'Time slot not booked or not your booking' })
  async cancelBooking(
    @Param('id') id: string,
    @Body(ValidationPipe) cancelDto: BookTimeSlotDto,
  ) {
    this.logger.log(`Canceling booking for time slot ${cancelDto.timeSlot} in plan ${id} by user ${cancelDto.userId}`);
    return this.plansService.cancelBooking(id, cancelDto.timeSlot, cancelDto.userId);
  }

  @Get(':id/available')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get available time slots for a plan' })
  @ApiParam({ name: 'id', description: 'Plan ID' })
  @ApiResponse({ status: 200, description: 'Available time slots retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  async getAvailableTimeSlots(@Param('id') id: string) {
    this.logger.log(`Getting available time slots for plan: ${id}`);
    const availableSlots = await this.plansService.getAvailableTimeSlots(id);
    return { availableSlots };
  }

  @Get('user/:userId/bookings')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all bookings for a user' })
  @ApiParam({ name: 'userId', description: 'User ID' })
  @ApiResponse({ status: 200, description: 'User bookings retrieved successfully' })
  async getUserBookings(@Param('userId') userId: string) {
    this.logger.log(`Getting bookings for user: ${userId}`);
    return this.plansService.getUserBookings(userId);
  }

  @Get('date/:date')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get plans by date' })
  @ApiParam({ 
    name: 'date', 
    description: 'Date in YYYY-MM-DD format',
    example: '2025-11-15'
  })
  @ApiResponse({ status: 200, description: 'Plans retrieved successfully' })
  async findByDate(@Param('date') date: string) {
    this.logger.log(`Getting plans for date: ${date}`);
    return this.plansService.findByDate(date);
  }

  @Get('date/:date/doctor/:doctorId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get plan by date and doctor' })
  @ApiParam({ 
    name: 'date', 
    description: 'Date in YYYY-MM-DD format',
    example: '2025-11-15'
  })
  @ApiParam({ name: 'doctorId', description: 'Doctor ID' })
  @ApiResponse({ status: 200, description: 'Plan retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Plan not found' })
  async findByDateAndDoctor(
    @Param('date') date: string,
    @Param('doctorId') doctorId: string,
  ) {
    this.logger.log(`Getting plan for date ${date} and doctor ${doctorId}`);
    const plan = await this.plansService.findByDateAndDoctor(date, doctorId);
    if (!plan) {
      throw new NotFoundException('Plan not found for the specified date and doctor');
    }
    return plan;
  }
}
