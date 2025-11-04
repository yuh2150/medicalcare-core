import { IsNotEmpty, IsString, IsArray } from 'class-validator';

export class CreateDoctorDto {
  @IsNotEmpty()
  @IsString()
  name: string;

  @IsNotEmpty()
  @IsString()
  specialty: string;

  @IsArray()
  schedule: string[];
}
