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
import { DoctorsService } from './doctors.service';
import { CreateDoctorDto, UpdateDoctorDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';
import { DoctorStatus } from '../../enums/doctor-status.enum';

@ApiTags('Doctors')
@Controller('api/doctors')
@ApiBearerAuth('JWT-auth')
export class DoctorsController {
  private readonly logger = new Logger(DoctorsController.name);

  constructor(private readonly doctorsService: DoctorsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a new doctor' })
  @ApiBody({ type: CreateDoctorDto })
  @ApiResponse({ status: 201, description: 'Doctor created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 409, description: 'Doctor already exists' })
  async create(@Body(ValidationPipe) createDto: CreateDoctorDto) {
    this.logger.log('Creating doctor');
    return this.doctorsService.create(createDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all doctors' })
  @ApiResponse({ status: 200, description: 'Doctors retrieved successfully' })
  async findAll() {
    this.logger.log('Getting all doctors');
    return this.doctorsService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get doctor by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID' })
  @ApiResponse({ status: 200, description: 'Doctor retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async findById(@Param('id') id: string) {
    this.logger.log(`Getting doctor by ID: ${id}`);
    return this.doctorsService.findById(id);
  }

  @Get('stats/count')
  @ApiOperation({ summary: 'Get total count of doctors' })
  @ApiResponse({ status: 200, description: 'Count retrieved successfully' })
  async getCount() {
    this.logger.log('Getting doctors count');
    const count = await this.doctorsService.count();
    return { count };
  }

  @Get('specialty/:specialtyId')
  @ApiOperation({ summary: 'Get doctors by specialty ID' })
  @ApiParam({ name: 'specialtyId', description: 'Specialty ID' })
  @ApiResponse({ status: 200, description: 'Doctors retrieved successfully' })
  async findBySpecialtyId(@Param('specialtyId') specialtyId: string) {
    this.logger.log(`Getting doctors for specialty: ${specialtyId}`);
    return this.doctorsService.findBySpecialtyId(specialtyId);
  }

  @Get('email/:email')
  @ApiOperation({ summary: 'Get doctor by email' })
  @ApiParam({ name: 'email', description: 'Doctor email' })
  @ApiResponse({ status: 200, description: 'Doctor retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async findByEmail(@Param('email') email: string) {
    this.logger.log(`Getting doctor by email: ${email}`);
    const doctor = await this.doctorsService.findByEmail(email);
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }
    return doctor;
  }

  @Get('phone/:phone')
  @ApiOperation({ summary: 'Get doctor by phone' })
  @ApiParam({ name: 'phone', description: 'Doctor phone number' })
  @ApiResponse({ status: 200, description: 'Doctor retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async findByPhone(@Param('phone') phone: string) {
    this.logger.log(`Getting doctor by phone: ${phone}`);
    const doctor = await this.doctorsService.findByPhone(phone);
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }
    return doctor;
  }

  @Get('status/:status')
  @ApiOperation({ summary: 'Get doctors by status' })
  @ApiParam({ 
    name: 'status', 
    description: 'Doctor status',
    enum: DoctorStatus,
  })
  @ApiResponse({ status: 200, description: 'Doctors retrieved successfully' })
  async findByStatus(@Param('status') status: DoctorStatus) {
    this.logger.log(`Getting doctors with status: ${status}`);
    return this.doctorsService.findByStatus(status);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update doctor by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID' })
  @ApiBody({ type: UpdateDoctorDto })
  @ApiResponse({ status: 200, description: 'Doctor updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateDto: UpdateDoctorDto,
  ) {
    this.logger.log(`Updating doctor: ${id}`);
    return this.doctorsService.update(id, updateDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete doctor by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID' })
  @ApiResponse({ status: 204, description: 'Doctor deleted successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async delete(@Param('id') id: string) {
    this.logger.log(`Deleting doctor: ${id}`);
    await this.doctorsService.delete(id);
  }
}
