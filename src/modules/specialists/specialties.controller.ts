import { ApiPageResponse } from '../../common/openapi';
import { Controller, Get, Query } from '@nestjs/common';
import { CollectionQueryDto } from '../../common/dto/collection-query.dto';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SpecialistsService } from './specialists.service';
import { SpecialtySummaryResponseDto } from './dto';

@ApiTags('Specialties')
@Controller('specialties')
export class SpecialtiesController {
  constructor(private readonly specialistsService: SpecialistsService) {}

  @Get()
  @ApiOperation({ summary: 'Get all specialties' })
  @ApiPageResponse(SpecialtySummaryResponseDto)
  async findAll(@Query() query: CollectionQueryDto) {
    const result = await this.specialistsService.findPage(query);
    return {
      ...result,
      data: result.data.map((specialty) => ({
        specialtyId: specialty._id.toString(),
        name: specialty.name,
      })),
    };
  }
}
