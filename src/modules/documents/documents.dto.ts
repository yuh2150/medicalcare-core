import {
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { DOCUMENT_STATUSES } from './document.schema';

export class DocumentUploadDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) category?: string;
}
export class DocumentUpdateDto extends DocumentUploadDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(255) filename?: string;
}
export class DocumentsQueryDto extends PaginationDto {
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @IsOptional() @IsString() @MaxLength(80) category?: string;
  @IsOptional() @IsIn(DOCUMENT_STATUSES) status?: string;
}
