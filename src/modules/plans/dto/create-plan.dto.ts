import { IsNotEmpty, IsString, IsDateString, IsArray } from 'class-validator';

export class CreatePlanDto {
  @IsNotEmpty()
  @IsString()
  doctorId: string;

  @IsNotEmpty()
  @IsDateString()
  date: string;

  @IsNotEmpty()
  @IsArray()
  timeSlots: string[];
}
