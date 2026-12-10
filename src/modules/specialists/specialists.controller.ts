import { ApiPageResponse } from '../../common/openapi';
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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import { SpecialistsService } from './specialists.service';
import { CreateSpecialistDto, UpdateSpecialistDto } from './dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';
import { ObjectIdValidationPipe } from '../../common/pipes/object-id-validation.pipe';

@ApiTags('Specialists')
@Controller('specialists')
export class SpecialistsController {
  private readonly logger = new Logger(SpecialistsController.name);

  constructor(private readonly specialistsService: SpecialistsService) {}

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Create a new specialist' })
  @ApiBody({ type: CreateSpecialistDto })
  @ApiResponse({ status: 201, description: 'Specialist created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 409, description: 'Specialist already exists' })
  async create(@Body(ValidationPipe) createDto: CreateSpecialistDto) {
    this.logger.log('Creating specialist');
    return this.specialistsService.create(createDto);
  }

  @Get()
  @ApiOperation({ summary: 'Get all specialists' })
  @ApiPageResponse()
  async findAll(@Query() query: CollectionQueryDto) {
    return this.specialistsService.findPage(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get specialist by ID' })
  @ApiParam({ name: 'id', description: 'Specialist ID' })
  @ApiResponse({
    status: 200,
    description: 'Specialist retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Specialist not found' })
  async findById(@Param('id', ObjectIdValidationPipe) id: string) {
    this.logger.log(`Getting specialist by ID: ${id}`);
    return this.specialistsService.findById(id);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({ summary: 'Update specialist by ID' })
  @ApiParam({ name: 'id', description: 'Specialist ID' })
  @ApiBody({ type: UpdateSpecialistDto })
  @ApiResponse({ status: 200, description: 'Specialist updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @ApiResponse({ status: 404, description: 'Specialist not found' })
  async update(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body(ValidationPipe) updateDto: UpdateSpecialistDto,
  ) {
    this.logger.log(`Updating specialist: ${id}`);
    return this.specialistsService.update(id, updateDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth('JWT-auth')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete specialist by ID' })
  @ApiParam({ name: 'id', description: 'Specialist ID' })
  @ApiResponse({ status: 204, description: 'Specialist deleted successfully' })
  @ApiResponse({ status: 404, description: 'Specialist not found' })
  async delete(@Param('id', ObjectIdValidationPipe) id: string) {
    this.logger.log(`Deleting specialist: ${id}`);
    await this.specialistsService.delete(id);
  }

  @Get('stats/count')
  @ApiOperation({ summary: 'Get total count of specialists' })
  @ApiResponse({ status: 200, description: 'Count retrieved successfully' })
  async getCount() {
    this.logger.log('Getting specialists count');
    const count = await this.specialistsService.count();
    return { count };
  }
}
