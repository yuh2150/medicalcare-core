import {
  Controller,
  Get,
  Param,
  Post,
  Put,
  Body,
  Delete,
  UseGuards,
  HttpCode,
  HttpStatus,
  Logger,
  ValidationPipe,
  Query,
} from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import {
  CreateAppointmentDto,
  UpdateAppointmentDto,
  ConfirmAppointmentDto,
  AppointmentCreatedResponseDto,
  AppointmentDetailResponseDto,
  AppointmentStatisticsResponseDto,
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';
import { AppointmentStatus } from '../../enums/appointment-status.enum';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';

@ApiTags('Appointments')
@Controller('api/appointments')
@ApiBearerAuth('JWT-auth')
export class AppointmentsController {
  private readonly logger = new Logger(AppointmentsController.name);

  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.CUSTOMER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new appointment (with automatic plan booking)' })
  @ApiBody({ type: CreateAppointmentDto })
  @ApiCreatedResponse({ type: AppointmentCreatedResponseDto, description: 'Appointment created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 409, description: 'Time slot already booked' })
  async create(@Body(ValidationPipe) createDto: CreateAppointmentDto): Promise<AppointmentCreatedResponseDto> {
    this.logger.log('Creating appointment');
    return this.appointmentsService.create(createDto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get all appointments' })
  @ApiOkResponse({ type: [AppointmentDetailResponseDto], description: 'Appointments retrieved successfully' })
  async findAll(): Promise<AppointmentDetailResponseDto[]> {
    this.logger.log('Getting all appointments');
    return this.appointmentsService.findAll();
  }

  @Get('statistics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get appointment statistics' })
  @ApiOkResponse({ type: AppointmentStatisticsResponseDto, description: 'Statistics retrieved successfully' })
  async getStatistics(): Promise<AppointmentStatisticsResponseDto> {
    this.logger.log('Getting appointment statistics');
    return this.appointmentsService.getStatistics();
  }

  @Get('status/:status')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get appointments by status' })
  @ApiParam({ 
    name: 'status', 
    description: 'Appointment status',
    enum: AppointmentStatus,
  })
  @ApiOkResponse({ type: [AppointmentDetailResponseDto], description: 'Appointments retrieved successfully' })
  async findByStatus(@Param('status') status: AppointmentStatus): Promise<AppointmentDetailResponseDto[]> {
    this.logger.log(`Getting appointments with status: ${status}`);
    return this.appointmentsService.findByStatus(status);
  }

  @Get('doctor/:doctorId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get appointments by doctor ID' })
  @ApiParam({ name: 'doctorId', description: 'Doctor ID' })
  @ApiOkResponse({ type: [AppointmentDetailResponseDto], description: 'Doctor appointments retrieved successfully' })
  async findByDoctorId(@Param('doctorId') doctorId: string): Promise<AppointmentDetailResponseDto[]> {
    this.logger.log(`Getting appointments for doctor: ${doctorId}`);
    return this.appointmentsService.findByDoctorId(doctorId);
  }

  @Get('customer/:customerId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get appointments by customer ID' })
  @ApiParam({ name: 'customerId', description: 'Customer ID' })
  @ApiOkResponse({ type: [AppointmentDetailResponseDto], description: 'Customer appointments retrieved successfully' })
  async findByCustomerId(@Param('customerId') customerId: string): Promise<AppointmentDetailResponseDto[]> {
    this.logger.log(`Getting appointments for customer: ${customerId}`);
    return this.appointmentsService.findByCustomerId(customerId);
  }

  @Get('date-range')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get appointments by date range' })
  @ApiQuery({ name: 'startDate', description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', description: 'End date (YYYY-MM-DD)' })
  @ApiOkResponse({ type: [AppointmentDetailResponseDto], description: 'Appointments retrieved successfully' })
  async findByDateRange(
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ): Promise<AppointmentDetailResponseDto[]> {
    this.logger.log(`Getting appointments between ${startDate} and ${endDate}`);
    return this.appointmentsService.findByDateRange(startDate, endDate);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get appointment by ID' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiOkResponse({ type: AppointmentDetailResponseDto, description: 'Appointment retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async findById(@Param('id') id: string): Promise<AppointmentDetailResponseDto> {
    this.logger.log(`Getting appointment by ID: ${id}`);
    return this.appointmentsService.findById(id);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update appointment by ID' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiBody({ type: UpdateAppointmentDto })
  @ApiResponse({ status: 200, description: 'Appointment updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  @ApiResponse({ status: 409, description: 'Time slot conflict' })
  async update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateDto: UpdateAppointmentDto,
  ) {
    this.logger.log(`Updating appointment: ${id}`);
    return this.appointmentsService.update(id, updateDto);
  }

  @Put(':id/confirm')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Confirm or change appointment status' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiBody({ type: ConfirmAppointmentDto })
  @ApiResponse({ status: 200, description: 'Appointment status updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid status transition' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async confirmAppointment(
    @Param('id') id: string,
    @Body(ValidationPipe) confirmDto: ConfirmAppointmentDto,
  ) {
    this.logger.log(`Confirming appointment: ${id} with status: ${confirmDto.status}`);
    return this.appointmentsService.confirmAppointment(id, confirmDto);
  }

  @Put(':id/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel appointment' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiResponse({ status: 200, description: 'Appointment cancelled successfully' })
  @ApiResponse({ status: 400, description: 'Cannot cancel completed appointment' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async cancelAppointment(
    @Param('id') id: string,
    @Body() body?: { reason?: string },
  ) {
    this.logger.log(`Canceling appointment: ${id}`);
    return this.appointmentsService.cancelAppointment(id, body?.reason);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete appointment by ID' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiResponse({ status: 204, description: 'Appointment deleted successfully' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async delete(@Param('id') id: string) {
    this.logger.log(`Deleting appointment: ${id}`);
    await this.appointmentsService.delete(id);
  }
}

