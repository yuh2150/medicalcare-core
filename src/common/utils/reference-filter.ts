import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';

/** Legacy reference fields may contain either BSON ObjectId or its hex string. */
export function referenceFilter(id: string) {
  if (!/^[0-9a-fA-F]{24}$/.test(id))
    throw new BadRequestException('Invalid reference identifier');
  return { $in: [new Types.ObjectId(id), id] };
}
