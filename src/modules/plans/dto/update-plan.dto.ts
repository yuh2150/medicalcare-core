import { IsOptional, IsString, IsDateString, IsArray } from 'class-validator';

export class UpdatePlanDto {
  @IsOptional()
  @IsString()
  doctorId?: string;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsArray()
  timeSlots?: string[];
}
