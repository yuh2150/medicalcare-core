import {
  Controller,
  Get,
  Param,
  Post,
  Body,
  Delete,
  UseGuards,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { OwnershipGuard } from '../../common/guards/ownership.guard';
import { ObjectIdValidationPipe } from '../../common/pipes/object-id-validation.pipe';
import { PaginationDto, PaginatedResponse } from '../../common/dto/pagination.dto';
import { GetUser } from '../../common/decorators/get-user.decorator';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Appointment } from './schemas/appointment.schema';


@ApiTags('Appointments')
@ApiBearerAuth('JWT-auth')
@Controller('api/appointments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all appointments with pagination' })
  @ApiQuery({ name: 'page', required: false, type: Number, example: 1 })
  @ApiQuery({ name: 'limit', required: false, type: Number, example: 10 })
  @ApiResponse({ status: 200, description: 'List of appointments' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAll(
    @Query() paginationDto: PaginationDto,
    @GetUser() user: { id: string; role: string },
  ): Promise<PaginatedResponse<Appointment>> {
    // Customers chỉ xem appointments của mình
    const filter = user.role === 'admin' ? {} : { customerId: user.id };
    return this.appointmentsService.findAll(paginationDto, filter);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get appointment by ID' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiResponse({ status: 200, description: 'Appointment details' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  @UseGuards(OwnershipGuard)
  async findById(
    @Param('id', ObjectIdValidationPipe) id: string,
    @GetUser() user: { id: string; role: string },
  ): Promise<Appointment> {
    return this.appointmentsService.findById(id, user);
  }

  @Post('book')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Book a new appointment' })
  @ApiResponse({ status: 201, description: 'Appointment created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async create(
    @Body() createAppointmentDto: CreateAppointmentDto,
    @GetUser('id') customerId: string,
  ): Promise<Appointment> {
    // Set customerId từ authenticated user để tránh spoofing
    return this.appointmentsService.create({
      ...createAppointmentDto,
      customerId,
    });
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cancel an appointment' })
  @ApiParam({ name: 'id', description: 'Appointment ID' })
  @ApiResponse({ status: 200, description: 'Appointment cancelled successfully' })
  @ApiResponse({ status: 403, description: 'Forbidden - Not the owner' })
  @ApiResponse({ status: 404, description: 'Appointment not found' })
  @UseGuards(OwnershipGuard)
  async delete(
    @Param('id', ObjectIdValidationPipe) id: string,
    @GetUser() user: { id: string; role: string },
  ): Promise<{ message: string }> {
    await this.appointmentsService.delete(id, user);
    return { message: 'Appointment cancelled successfully' };
  }
}

