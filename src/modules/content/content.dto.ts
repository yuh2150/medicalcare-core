import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PartialType } from '@nestjs/swagger';
import { CollectionQueryDto } from '../../common/dto/collection-query.dto';
import { PaginationDto } from '../../common/dto/pagination.dto';

export class PublicArticleQueryDto extends PaginationDto {
  @IsOptional() @IsString() @MaxLength(100) search?: string;
}

export class ContentQueryDto extends CollectionQueryDto {
  @IsOptional() @IsIn(['consultation', 'medicine', 'package']) type?: string;
  @IsOptional() @IsIn(['pending', 'paid', 'refunded']) paymentStatus?: string;
  @IsOptional() @IsString() @MaxLength(100) author?: string;
  @IsOptional() @IsString() @MaxLength(30) category?: string;
  @IsOptional() @IsString() @MaxLength(30) level?: string;
  @IsOptional() @IsString() @MaxLength(30) action?: string;
  @IsOptional() @IsString() @MaxLength(30) entity?: string;
  @IsOptional() @IsString() @MaxLength(30) userRole?: string;
}
export class CreateArticleDto {
  @IsString() @MinLength(2) @MaxLength(200) title: string;
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  @MaxLength(200)
  slug: string;
  @IsOptional() @IsString() @MaxLength(1000) excerpt?: string;
  @IsString() @MinLength(1) @MaxLength(50000) content: string;
  @IsOptional() @IsString() @MaxLength(100) authorName?: string;
  @IsOptional() @IsString() @MaxLength(100) categoryName?: string;
  @IsOptional() @IsString() @MaxLength(1000) featuredImage?: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(30)
  @IsString({ each: true })
  @MaxLength(50, { each: true })
  tags?: string[];
  @IsOptional() @IsIn(['draft', 'published', 'archived']) status?:
    'draft' | 'published' | 'archived';
}
export class UpdateArticleDto extends PartialType(CreateArticleDto) {}
export class UpdateMediaDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(255) originalName?: string;
  @IsOptional() @IsString() @MaxLength(500) alt?: string;
  @IsOptional()
  @IsIn(['avatar', 'article', 'banner', 'general'])
  category?: string;
}
export class CreateContactDto {
  @IsString() @MinLength(2) @MaxLength(100) name: string;
  @IsEmail() @MaxLength(254) email: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsString() @MinLength(2) @MaxLength(200) subject: string;
  @IsString() @MinLength(1) @MaxLength(5000) message: string;
}
class OrderItemDto {
  @IsOptional() @IsString() @MaxLength(100) id?: string;
  @IsString() @MinLength(1) @MaxLength(200) name: string;
  @IsInt() @Min(1) @Max(10000) quantity: number;
  @IsNumber() @Min(0) @Max(1000000000) price: number;
}
export class CreateOrderDto {
  @IsMongoId() patientId: string;
  @IsOptional() @IsMongoId() doctorId?: string;
  @IsIn(['consultation', 'medicine', 'package']) type: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];
  @IsOptional()
  @IsIn(['pending', 'confirmed', 'completed', 'cancelled'])
  status?: string;
  @IsOptional() @IsIn(['pending', 'paid', 'refunded']) paymentStatus?: string;
  @IsOptional() @IsString() @MaxLength(100) paymentMethod?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}
export class UpdateOrderDto extends PartialType(CreateOrderDto) {}
export class OrderStatusDto {
  @IsIn(['pending', 'confirmed', 'completed', 'cancelled']) status: string;
}
