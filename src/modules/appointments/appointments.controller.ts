import { ApiPageResponse } from '../../common/openapi';
import { CancelAppointmentDto } from './dto/cancel-appointment.dto';
import { Query } from '@nestjs/common';
import { CollectionQueryDto } from '../../common/dto/collection-query.dto';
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
import { GetUser } from '../../common/decorators/get-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ObjectIdValidationPipe } from '../../common/pipes/object-id-validation.pipe';

@ApiTags('Appointments')
@Controller('appointments')
@ApiBearerAuth('JWT-auth')
export class AppointmentsController {
  private readonly logger = new Logger(AppointmentsController.name);

  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Create a new appointment (with automatic plan booking)',
  })
  @ApiBody({ type: CreateAppointmentDto })
  @ApiCreatedResponse({
    type: AppointmentCreatedResponseDto,
    description: 'Appointment created successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 409, description: 'Time slot already booked' })
  async create(
    @Body(ValidationPipe) createDto: CreateAppointmentDto,
    @GetUser() user: AuthenticatedUser,
  ): Promise<AppointmentCreatedResponseDto> {
    return this.appointmentsService.create(createDto, user);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get all appointments' })
  @ApiPageResponse(AppointmentDetailResponseDto)
  async findAll(@Query() query: CollectionQueryDto) {
    return this.appointmentsService.findPage(query);
  }

  @Get('statistics')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get appointment statistics' })
  @ApiOkResponse({
    type: AppointmentStatisticsResponseDto,
    description: 'Statistics retrieved successfully',
  })
  async getStatistics(): Promise<AppointmentStatisticsResponseDto> {
    this.logger.log('Getting appointment statistics');
    return this.appointmentsService.getStatistics();
  }

  @Get('status/:status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get appointments by status' })
  @ApiParam({
    name: 'status',
    description: 'Appointment status',
    enum: AppointmentStatus,
  })
  @ApiPageResponse(AppointmentDetailResponseDto)
  async findByStatus(
    @Param('status') status: AppointmentStatus,
    @Query() query: CollectionQueryDto,
  ) {
    query.status = status;
    return this.appointmentsService.findPage(query);
  }

  @Get('doctor/me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.DOCTOR)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get appointments for the authenticated doctor' })
  @ApiPageResponse(AppointmentDetailResponseDto)
  async findMyDoctorAppointments(
    @GetUser() user: AuthenticatedUser,
    @Query() query: CollectionQueryDto,
  ) {
    return this.appointmentsService.findByDoctorEmailForActor(user, query);
  }

  @Get('doctor/:doctorId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get appointments by doctor ID' })
  @ApiParam({ name: 'doctorId', description: 'Doctor ID' })
  @ApiPageResponse(AppointmentDetailResponseDto)
  async findByDoctorId(
    @Param('doctorId', ObjectIdValidationPipe) doctorId: string,
    @Query() query: CollectionQueryDto,
  ) {
    query.doctorId = doctorId;
    return this.appointmentsService.findPage(query);
  }

  @Get('customer/:customerId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get appointments by customer ID' })
  @ApiParam({ name: 'customerId', description: 'Customer ID' })
  @ApiPageResponse(AppointmentDetailResponseDto)
  async findByCustomerId(
    @Param('customerId', ObjectIdValidationPipe) customerId: string,
    @GetUser() user: AuthenticatedUser,
    @Query() query: CollectionQueryDto,
  ) {
    return this.appointmentsService.findByCustomerIdForActor(
      customerId,
      user,
      query,
    );
  }

  @Get('date-range')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get appointments by date range' })
  @ApiQuery({ name: 'startDate', description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', description: 'End date (YYYY-MM-DD)' })
  @ApiPageResponse(AppointmentDetailResponseDto)
  async findByDateRange(@Query() query: CollectionQueryDto) {
    query.dateFrom = query.startDate ?? query.dateFrom;
    query.dateTo = query.endDate ?? query.dateTo;
    return this.appointmentsService.findPage(query);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.CUSTOMER)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get appointment by ID' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiOkResponse({
    type: AppointmentDetailResponseDto,
    description: 'Appointment retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async findById(
    @Param('id', ObjectIdValidationPipe) id: string,
    @GetUser() user: AuthenticatedUser,
  ): Promise<AppointmentDetailResponseDto> {
    return this.appointmentsService.findByIdForActor(id, user);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update appointment by ID' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiBody({ type: UpdateAppointmentDto })
  @ApiResponse({ status: 200, description: 'Appointment updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  @ApiResponse({ status: 409, description: 'Time slot conflict' })
  async update(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body(ValidationPipe) updateDto: UpdateAppointmentDto,
  ) {
    this.logger.log(`Updating appointment: ${id}`);
    return this.appointmentsService.update(id, updateDto);
  }

  @Put(':id/confirm')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.DOCTOR)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Confirm or change appointment status' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiBody({ type: ConfirmAppointmentDto })
  @ApiResponse({
    status: 200,
    description: 'Appointment status updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid status transition' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async confirmAppointment(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body(ValidationPipe) confirmDto: ConfirmAppointmentDto,
    @GetUser() user: AuthenticatedUser,
  ) {
    this.logger.log(
      `Confirming appointment: ${id} with status: ${confirmDto.status}`,
    );
    return this.appointmentsService.confirmAppointment(id, confirmDto, user);
  }

  @Put(':id/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Cancel appointment' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiResponse({
    status: 200,
    description: 'Appointment cancelled successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Cannot cancel completed appointment',
  })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async cancelAppointment(
    @Param('id', ObjectIdValidationPipe) id: string,
    @GetUser() user: AuthenticatedUser,
    @Body() body: CancelAppointmentDto,
  ) {
    return this.appointmentsService.cancelAppointment(id, user, body.reason);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete appointment by ID' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiResponse({ status: 204, description: 'Appointment deleted successfully' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  async delete(@Param('id', ObjectIdValidationPipe) id: string) {
    this.logger.log(`Deleting appointment: ${id}`);
    await this.appointmentsService.delete(id);
  }
}
