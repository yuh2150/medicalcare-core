import { Controller, Get, Param, Post, Body, Put, Delete } from '@nestjs/common';
import { SpecialistsService } from './specialists.service';
import { CreateSpecialistDto } from './dto/create-specialist.dto';
import { UpdateSpecialistDto } from './dto/update-specialist.dto';

@Controller('api/specialists')
export class SpecialistsController {
  constructor(private readonly specialistsService: SpecialistsService) {}

  @Get()
  async findAll() {
    return this.specialistsService.findAll();
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    return this.specialistsService.findById(id);
  }

  @Post()
  async create(@Body() createSpecialistDto: CreateSpecialistDto) {
    return this.specialistsService.create(createSpecialistDto);
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body() updateSpecialistDto: UpdateSpecialistDto,
  ) {
    return this.specialistsService.update(id, updateSpecialistDto);
  }

  @Delete(':id')
  async delete(@Param('id') id: string) {
    return this.specialistsService.delete(id);
  }
}
