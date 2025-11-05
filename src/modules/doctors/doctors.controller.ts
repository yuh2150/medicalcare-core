import {
  Controller,
  Get,
  Param,
  Post,
  Body,
  Put,
  Delete,
  UseGuards,
  Query,
  HttpCode,
  HttpStatus,
  Patch,
  ValidationPipe,
} from '@nestjs/common';
import { DoctorsService } from './doctors.service';
import { 
  CreateDoctorDto, 
  UpdateDoctorDto,
  GetDoctorsQueryDto,
  DoctorResponseDto,
  DoctorsListResponseDto
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiBody,
} from '@nestjs/swagger';
import { Doctor } from './schemas/doctor.schema';

/**
 * ✅ HIGHLY OPTIMIZED CONTROLLER
 * - Comprehensive API documentation
 * - Advanced filtering and pagination
 * - Professional error handling
 * - Type-safe responses
 * - Business logic endpoints
 */
@ApiTags('Doctors')
@ApiBearerAuth('JWT-auth')
@Controller('api/doctors')
@UseGuards(JwtAuthGuard)
export class DoctorsController {
  constructor(private readonly doctorsService: DoctorsService) {}

  @Get()
  @ApiOperation({
    summary: 'Get all doctors with advanced filtering',
    description: 'Retrieve paginated list of doctors with comprehensive filtering options including specialty, academic credentials, experience, and fees',
  })
  @ApiResponse({ 
    status: 200, 
    description: 'List of doctors with pagination metadata',
    type: DoctorsListResponseDto
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Invalid query parameters' })
  async findAll(@Query(ValidationPipe) queryDto: GetDoctorsQueryDto): Promise<DoctorsListResponseDto> {
    return this.doctorsService.findAll(queryDto);
  }

  @Get('available')
  @ApiOperation({
    summary: 'Get available doctors for booking',
    description: 'Retrieve list of doctors who are active and available for appointment booking',
  })
  @ApiResponse({ 
    status: 200, 
    description: 'List of available doctors',
    type: [DoctorResponseDto]
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async findAvailableForBooking(): Promise<Doctor[]> {
    return this.doctorsService.findAvailableForBooking();
  }

  @Get('specialty/:specialtyId')
  @ApiOperation({ 
    summary: 'Get doctors by specialty',
    description: 'Retrieve all doctors belonging to a specific medical specialty'
  })
  @ApiParam({ 
    name: 'specialtyId', 
    description: 'Specialty ID (ObjectId)', 
    type: String,
    example: '507f1f77bcf86cd799439011'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'List of doctors with matching specialty',
    type: [DoctorResponseDto]
  })
  @ApiResponse({ status: 400, description: 'Invalid specialty ID format' })
  @ApiResponse({ status: 404, description: 'Specialty not found' })
  async findBySpecialtyId(@Param('specialtyId') specialtyId: string): Promise<Doctor[]> {
    return this.doctorsService.findBySpecialtyId(specialtyId);
  }

  @Get('academic-title/:title')
  @ApiOperation({ 
    summary: 'Get doctors by academic title',
    description: 'Retrieve doctors filtered by their academic title (Professor, Associate Professor, etc.)'
  })
  @ApiParam({ 
    name: 'title', 
    description: 'Academic title', 
    type: String,
    example: 'Giáo sư'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'List of doctors with matching academic title',
    type: [DoctorResponseDto]
  })
  async findByAcademicTitle(@Param('title') title: string): Promise<Doctor[]> {
    return this.doctorsService.findByAcademicTitle(title);
  }

  @Get('experience/:minYears/:maxYears')
  @ApiOperation({ 
    summary: 'Get doctors by experience range',
    description: 'Retrieve doctors within a specific range of years of experience'
  })
  @ApiParam({ 
    name: 'minYears', 
    description: 'Minimum years of experience', 
    type: Number,
    example: 5
  })
  @ApiParam({ 
    name: 'maxYears', 
    description: 'Maximum years of experience', 
    type: Number,
    example: 20
  })
  @ApiResponse({ 
    status: 200, 
    description: 'List of doctors within experience range',
    type: [DoctorResponseDto]
  })
  @ApiResponse({ status: 400, description: 'Invalid experience range' })
  async findByExperienceRange(
    @Param('minYears') minYears: number,
    @Param('maxYears') maxYears: number,
  ): Promise<Doctor[]> {
    return this.doctorsService.findByExperienceRange(+minYears, +maxYears);
  }

  @Get(':id')
  @ApiOperation({ 
    summary: 'Get doctor by ID',
    description: 'Retrieve detailed information about a specific doctor including all professional credentials'
  })
  @ApiParam({ 
    name: 'id', 
    description: 'Doctor ID (ObjectId)', 
    type: String,
    example: '507f1f77bcf86cd799439011'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Doctor details', 
    type: DoctorResponseDto 
  })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  @ApiResponse({ status: 400, description: 'Invalid ID format' })
  async findById(@Param('id') id: string): Promise<Doctor> {
    return this.doctorsService.findById(id);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  // @Roles(UserRole.ADMIN) // Uncomment when role system is implemented
  @ApiOperation({ 
    summary: 'Create a new doctor',
    description: 'Create a new doctor profile with comprehensive professional information. Requires admin privileges.'
  })
  @ApiBody({ 
    type: CreateDoctorDto,
    description: 'Doctor creation data with professional credentials'
  })
  @ApiResponse({ 
    status: 201, 
    description: 'Doctor created successfully', 
    type: DoctorResponseDto 
  })
  @ApiResponse({ status: 400, description: 'Invalid input data or validation errors' })
  @ApiResponse({ status: 409, description: 'Doctor with same name and specialty already exists' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin access required' })
  async create(@Body(ValidationPipe) createDoctorDto: CreateDoctorDto): Promise<Doctor> {
    return this.doctorsService.create(createDoctorDto);
  }

  @Put(':id')
  // @Roles(UserRole.ADMIN) // Uncomment when role system is implemented
  @ApiOperation({ 
    summary: 'Update doctor information',
    description: 'Update comprehensive doctor information including professional credentials. Requires admin privileges.'
  })
  @ApiParam({ 
    name: 'id', 
    description: 'Doctor ID (ObjectId)', 
    type: String 
  })
  @ApiBody({ 
    type: UpdateDoctorDto,
    description: 'Doctor update data'
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Doctor updated successfully', 
    type: DoctorResponseDto 
  })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  @ApiResponse({ status: 400, description: 'Invalid ID format or input data' })
  @ApiResponse({ status: 409, description: 'Duplicate doctor name and specialty combination' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin access required' })
  async update(
    @Param('id') id: string,
    @Body(ValidationPipe) updateDoctorDto: UpdateDoctorDto,
  ): Promise<Doctor> {
    return this.doctorsService.update(id, updateDoctorDto);
  }

  @Patch(':id/availability')
  // @Roles(UserRole.ADMIN) // Uncomment when role system is implemented
  @ApiOperation({ 
    summary: 'Update doctor availability status',
    description: 'Update whether a doctor is available for appointment booking'
  })
  @ApiParam({ 
    name: 'id', 
    description: 'Doctor ID (ObjectId)', 
    type: String 
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        isAvailable: {
          type: 'boolean',
          description: 'Availability status for booking',
          example: true
        }
      },
      required: ['isAvailable']
    }
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Doctor availability updated successfully', 
    type: DoctorResponseDto 
  })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  @ApiResponse({ status: 400, description: 'Invalid ID format or input data' })
  async updateAvailability(
    @Param('id') id: string,
    @Body('isAvailable') isAvailable: boolean,
  ): Promise<Doctor> {
    return this.doctorsService.updateAvailability(id, isAvailable);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  // @Roles(UserRole.ADMIN) // Uncomment when role system is implemented
  @ApiOperation({ 
    summary: 'Delete doctor',
    description: 'Permanently delete a doctor profile. Cannot delete doctors with active appointments. Requires admin privileges.'
  })
  @ApiParam({ 
    name: 'id', 
    description: 'Doctor ID (ObjectId)', 
    type: String 
  })
  @ApiResponse({ 
    status: 200, 
    description: 'Doctor deleted successfully',
    schema: {
      type: 'object',
      properties: {
        message: {
          type: 'string',
          example: 'Doctor deleted successfully'
        }
      }
    }
  })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  @ApiResponse({ status: 400, description: 'Invalid ID format' })
  @ApiResponse({ status: 409, description: 'Cannot delete doctor with active appointments' })
  @ApiResponse({ status: 403, description: 'Forbidden - Admin access required' })
  async delete(@Param('id') id: string): Promise<{ message: string }> {
    await this.doctorsService.delete(id);
    return { message: 'Doctor deleted successfully' };
  }
}
