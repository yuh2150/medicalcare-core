import {
  PipeTransform,
  Injectable,
  BadRequestException,
  ArgumentMetadata,
} from '@nestjs/common';

/**
 * Validation pipe để validate ObjectId format
 * Sử dụng cho route parameters
 */
@Injectable()
export class ObjectIdValidationPipe implements PipeTransform<string, string> {
  transform(value: string, metadata: ArgumentMetadata): string {
    if (!value || !/^[0-9a-fA-F]{24}$/.test(value)) {
      throw new BadRequestException(
        `Invalid ${metadata.data || 'ID'} format. Must be a valid MongoDB ObjectId`,
      );
    }
    return value;
  }
}
