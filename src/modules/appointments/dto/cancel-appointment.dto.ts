import { IsOptional, IsString, MaxLength } from 'class-validator';
export class CancelAppointmentDto {
  @IsOptional() @IsString() @MaxLength(900) reason?: string;
}
