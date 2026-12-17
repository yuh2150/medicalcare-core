import { ApiPageResponse } from '../../common/openapi';
import { clinicClock } from '../../common/utils/clinic-day';
import { futureSlots } from '../../common/utils/public-availability';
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
  Query,
  BadRequestException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiBody,
  ApiQuery,
} from '@nestjs/swagger';
import { DoctorsService } from './doctors.service';
import {
  CreateDoctorDto,
  UpdateDoctorDto,
  DoctorSummaryResponseDto,
  DoctorPlanResponseDto,
  DoctorAvailableSlotsResponseDto,
} from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';
import { DoctorStatus } from '../../enums/doctor-status.enum';
import { SpecialistsService } from '../specialists/specialists.service';
import { PlansService } from '../plans/plans.service';
import { ObjectIdValidationPipe } from '../../common/pipes/object-id-validation.pipe';
import { ITimeSlot } from '../plans/interfaces/time-slot.interface';
import { Doctor, DoctorDocument } from './schemas/doctor.schema';

@ApiTags('Doctors')
@Controller('doctors')
export class DoctorsController {
  private readonly logger = new Logger(DoctorsController.name);

  constructor(
    private readonly doctorsService: DoctorsService,
    private readonly specialistsService: SpecialistsService,
    private readonly plansService: PlansService,
  ) {}

  private toSummary(
    doctor: DoctorDocument,
    fallbackSpecialty?: { id: string; name: string },
  ): DoctorSummaryResponseDto {
    const specialty = this.getSpecialtyReference(doctor.specialtyId);
    const raw = doctor.toObject<Doctor>() as unknown as Record<string, unknown>;
    delete raw.email;
    delete raw.phone;
    return {
      ...(raw as unknown as Doctor),
      id: doctor._id.toString(),
      _id: doctor._id.toString(),
      doctorId: doctor._id.toString(),
      name: doctor.name,
      specialtyId: fallbackSpecialty?.id ?? specialty.id,
      specialtyName: fallbackSpecialty?.name ?? specialty.name,
      phone: null,
      status: doctor.status,
    };
  }

  private getSpecialtyReference(value: unknown): {
    id: string | null;
    name: string | null;
  } {
    if (value instanceof Types.ObjectId) {
      return { id: value.toString(), name: null };
    }
    if (typeof value === 'object' && value !== null && '_id' in value) {
      const reference = value as { _id: unknown; name?: unknown };
      return {
        id:
          reference._id instanceof Types.ObjectId
            ? reference._id.toString()
            : null,
        name: typeof reference.name === 'string' ? reference.name : null,
      };
    }
    return { id: null, name: null };
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new doctor' })
  @ApiBody({ type: CreateDoctorDto })
  @ApiResponse({ status: 201, description: 'Doctor created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 409, description: 'Doctor already exists' })
  async create(@Body() createDto: CreateDoctorDto) {
    this.logger.log('Creating doctor');
    const created = await this.doctorsService.create(createDto);
    return this.toSummary(
      await this.doctorsService.findById(created._id.toString()),
    );
  }

  @Get()
  @ApiOperation({ summary: 'Get all doctors' })
  @ApiQuery({
    name: 'specialty',
    required: false,
    description: 'Specialty name',
  })
  @ApiPageResponse(DoctorSummaryResponseDto)
  async findAll(@Query() query: CollectionQueryDto) {
    if (query.specialty) {
      const specialty = await this.specialistsService.findByName(
        query.specialty,
      );
      if (!specialty)
        return {
          data: [],
          pagination: {
            page: query.page,
            limit: query.limit,
            total: 0,
            totalPages: 0,
            hasNext: false,
            hasPrev: false,
          },
        };
      query.specialtyId = specialty._id.toString();
    }
    const result = await this.doctorsService.findPage(query);
    return {
      ...result,
      data: result.data.map((doctor) => this.toSummary(doctor)),
    };
  }

  @Get('search')
  @ApiOperation({ summary: 'Search doctors by name' })
  @ApiQuery({
    name: 'name',
    required: true,
    description: 'Doctor name keyword',
  })
  @ApiPageResponse(DoctorSummaryResponseDto)
  async searchByName(@Query() query: CollectionQueryDto) {
    if (!query.name?.trim())
      throw new BadRequestException('name query parameter is required');
    query.search = query.name.trim();
    return this.findAll(query);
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
  @ApiPageResponse(DoctorSummaryResponseDto)
  async findBySpecialtyId(
    @Param('specialtyId', ObjectIdValidationPipe) specialtyId: string,
    @Query() query: CollectionQueryDto,
  ) {
    query.specialtyId = specialtyId;
    query.status ??= 'active';
    return this.findAll(query);
  }

  @Get('email/:email')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get doctor by email (admin only)' })
  @ApiParam({ name: 'email', description: 'Doctor email' })
  @ApiResponse({ status: 200, description: 'Doctor retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async findByEmail(@Param('email') email: string) {
    this.logger.log('Getting doctor by email');
    const doctor = await this.doctorsService.findByEmail(email);
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }
    return doctor;
  }

  @Get('phone/:phone')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Get doctor by phone (admin only)' })
  @ApiParam({ name: 'phone', description: 'Doctor phone number' })
  @ApiResponse({ status: 200, description: 'Doctor retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async findByPhone(@Param('phone') phone: string) {
    this.logger.log('Getting doctor by phone');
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
  @ApiPageResponse(DoctorSummaryResponseDto)
  async findByStatus(
    @Param('status') status: DoctorStatus,
    @Query() query: CollectionQueryDto,
  ) {
    query.status = status;
    return this.findAll(query);
  }

  @Get(':doctorId/schedule')
  @ApiOperation({ summary: 'Public booking availability for a doctor' })
  @ApiPageResponse()
  async getSchedule(
    @Param('doctorId', ObjectIdValidationPipe) doctorId: string,
    @Query() query: CollectionQueryDto,
  ) {
    const doctor = await this.doctorsService.findById(doctorId);
    if (doctor.deletedAt || doctor.status !== DoctorStatus.ACTIVE)
      throw new NotFoundException('Doctor is not available for booking');
    query.dateFrom ??= clinicClock().date;
    query.sortBy ??= 'date';
    query.sortOrder ??= 'asc';
    query.doctorId = doctorId;
    const page = await this.plansService.findPage(query);
    return {
      ...page,
      data: page.data.map((plan) => ({
        id: plan._id.toString(),
        doctorId,
        date: plan.date.toISOString().slice(0, 10),
        timeSlots: futureSlots(plan.date, plan.timeSlots).map((slot) => ({
          time: slot.time,
          isBooked: slot.isBooked,
        })),
      })),
    };
  }

  @Get(':doctorId/plans')
  @ApiOperation({ summary: 'Get plan by doctor ID and date' })
  @ApiParam({ name: 'doctorId', description: 'Doctor ID' })
  @ApiQuery({
    name: 'date',
    required: true,
    description: 'Date in YYYY-MM-DD format',
  })
  @ApiOkResponse({
    type: DoctorPlanResponseDto,
    description: 'Plan retrieved successfully',
  })
  async findPlanByDoctorAndDate(
    @Param('doctorId', ObjectIdValidationPipe) doctorId: string,
    @Query('date') date?: string,
  ): Promise<DoctorPlanResponseDto> {
    if (!date || !date.trim()) {
      throw new BadRequestException('date query parameter is required');
    }

    const doctor = await this.doctorsService.findById(doctorId);
    if (doctor.deletedAt || doctor.status !== DoctorStatus.ACTIVE)
      throw new NotFoundException('Doctor is not available for booking');

    const plan = await this.plansService.findByDateAndDoctor(
      date.trim(),
      doctorId,
    );
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    return {
      planId: plan._id.toString(),
      doctorId,
      date: new Date(plan.date).toISOString().split('T')[0],
      timeSlots: futureSlots(plan.date, plan.timeSlots).map(
        (slot: ITimeSlot) => slot.time,
      ),
    };
  }

  @Get(':doctorId/available-slots')
  @ApiOperation({ summary: 'Get available slots by doctor ID and date' })
  @ApiParam({ name: 'doctorId', description: 'Doctor ID' })
  @ApiQuery({
    name: 'date',
    required: true,
    description: 'Date in YYYY-MM-DD format',
  })
  @ApiOkResponse({
    type: DoctorAvailableSlotsResponseDto,
    description: 'Available slots retrieved successfully',
  })
  async getAvailableSlotsByDoctorAndDate(
    @Param('doctorId', ObjectIdValidationPipe) doctorId: string,
    @Query('date') date?: string,
  ): Promise<DoctorAvailableSlotsResponseDto> {
    if (!date || !date.trim()) {
      throw new BadRequestException('date query parameter is required');
    }

    const doctor = await this.doctorsService.findById(doctorId);
    if (doctor.deletedAt || doctor.status !== DoctorStatus.ACTIVE)
      throw new NotFoundException('Doctor is not available for booking');

    const plan = await this.plansService.findByDateAndDoctor(
      date.trim(),
      doctorId,
    );
    if (!plan) {
      throw new NotFoundException('Plan not found');
    }

    const availableSlots = futureSlots(plan.date, plan.timeSlots)
      .filter((slot: ITimeSlot) => !slot.isBooked)
      .map((slot: ITimeSlot) => slot.time);

    return {
      doctorId,
      date: new Date(plan.date).toISOString().split('T')[0],
      planId: plan._id.toString(),
      availableSlots,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get doctor by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID' })
  @ApiResponse({ status: 200, description: 'Doctor retrieved successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async findById(@Param('id', ObjectIdValidationPipe) id: string) {
    this.logger.log(`Getting doctor by ID: ${id}`);
    return this.toSummary(await this.doctorsService.findById(id));
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update doctor by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID' })
  @ApiBody({ type: UpdateDoctorDto })
  @ApiResponse({ status: 200, description: 'Doctor updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async update(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body(ValidationPipe) updateDto: UpdateDoctorDto,
  ) {
    this.logger.log(`Updating doctor: ${id}`);
    await this.doctorsService.update(id, updateDto);
    return this.toSummary(await this.doctorsService.findById(id));
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete doctor by ID' })
  @ApiParam({ name: 'id', description: 'Doctor ID' })
  @ApiResponse({ status: 204, description: 'Doctor deleted successfully' })
  @ApiResponse({ status: 404, description: 'Doctor not found' })
  async delete(@Param('id', ObjectIdValidationPipe) id: string) {
    this.logger.log(`Deleting doctor: ${id}`);
    await this.doctorsService.delete(id);
  }
}
