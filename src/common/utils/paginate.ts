import { BadRequestException } from '@nestjs/common';
import { QueryFilter, Model, PopulateOptions } from 'mongoose';
import { CollectionQueryDto } from '../dto/collection-query.dto';

export function escapedSearch(input: string): RegExp {
  return new RegExp(input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

export async function paginate<T>(
  model: Model<T>,
  query: CollectionQueryDto,
  filter: QueryFilter<T>,
  populate: PopulateOptions[] = [],
) {
  if (query.dateFrom && query.dateTo && query.dateFrom > query.dateTo)
    throw new BadRequestException('dateFrom must not exceed dateTo');
  const [data, total] = await Promise.all([
    model
      .find(filter)
      .sort({
        [query.sortBy ?? 'createdAt']: query.sortOrder === 'asc' ? 1 : -1,
        _id: 1,
      })
      .skip(query.skip)
      .limit(query.limit)
      .populate(populate)
      .exec(),
    model.countDocuments(filter).exec(),
  ]);
  const totalPages = Math.ceil(total / query.limit);
  return {
    data,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNext: query.page < totalPages,
      hasPrev: query.page > 1,
    },
  };
}
