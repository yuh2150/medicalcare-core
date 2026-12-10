import {
  IsDateString,
  IsNumber,
  Min,
  Matches,
  IsEnum,
  IsIn,
  IsMongoId,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationDto } from './pagination.dto';
import { UserRole } from '../../enums/user-role.enum';

export class CollectionQueryDto extends PaginationDto {
  @IsOptional() @IsDateString({ strict: true }) startDate?: string;
  @IsOptional() @IsDateString({ strict: true }) endDate?: string;
  @IsOptional() @IsString() @MaxLength(100) name?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) maxFee?: number;
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @IsOptional() @IsString() @MaxLength(100) specialty?: string;
  @IsOptional() @IsMongoId() specialtyId?: string;
  @IsOptional() @IsMongoId() doctorId?: string;
  @IsOptional() @IsMongoId() customerId?: string;
  @IsOptional() @IsEnum(UserRole) role?: UserRole;
  @IsOptional() @IsString() @MaxLength(30) status?: string;
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  date?: string;
  @IsOptional() @IsDateString({ strict: true }) dateFrom?: string;
  @IsOptional() @IsDateString({ strict: true }) dateTo?: string;
  @IsOptional()
  @IsIn([
    'name',
    'createdAt',
    'date',
    'consultationFee',
    'status',
    'title',
    'authorName',
    'viewsCount',
    'publishedAt',
    'patientName',
    'doctorName',
    'type',
    'totalAmount',
    'paymentStatus',
    'role',
  ])
  sortBy?:
    | 'name'
    | 'createdAt'
    | 'date'
    | 'consultationFee'
    | 'status'
    | 'title'
    | 'authorName'
    | 'viewsCount'
    | 'publishedAt'
    | 'patientName'
    | 'doctorName'
    | 'type'
    | 'totalAmount'
    | 'paymentStatus'
    | 'role';
  @IsOptional() @IsIn(['asc', 'desc']) sortOrder?: 'asc' | 'desc';
}
