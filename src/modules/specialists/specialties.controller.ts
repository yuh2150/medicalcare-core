import {
  Controller,
  Get,
  Logger,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiOkResponse,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SpecialistsService } from './specialists.service';
import { SpecialtySummaryResponseDto } from './dto';

@ApiTags('Specialties')
@Controller('api/specialties')
export class SpecialtiesController {
  private readonly logger = new Logger(SpecialtiesController.name);

  constructor(private readonly specialistsService: SpecialistsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all specialties' })
  @ApiOkResponse({ type: [SpecialtySummaryResponseDto], description: 'Specialties retrieved successfully' })
  async findAll(): Promise<SpecialtySummaryResponseDto[]> {
    this.logger.log('Getting all specialties');
    const specialties = await this.specialistsService.findAll();

    return specialties.map((specialty: any) => ({
      specialtyId: specialty.id,
      name: specialty.name,
    }));
  }
}