import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { Model, Document, FilterQuery, UpdateQuery } from 'mongoose';

/**
 * Base Repository với các CRUD operations chung
 * Tránh code duplication giữa các repositories
 */
@Injectable()
export abstract class BaseRepository<T extends Document> {
  protected abstract readonly modelName: string;

  constructor(protected readonly model: Model<T>) {}

  /**
   * Find all entities với pagination và filtering
   */
  async findAll(
    filter?: FilterQuery<T>,
    options?: { limit?: number; skip?: number; sort?: any; select?: string },
  ): Promise<T[]> {
    let query = this.model.find(filter || {});

    if (options?.skip) query = query.skip(options.skip);
    if (options?.limit) query = query.limit(options.limit);
    if (options?.sort) query = query.sort(options.sort);
    if (options?.select) query = query.select(options.select);

    return query.exec();
  }

  /**
   * Find by ID với validation
   */
  async findById(id: string): Promise<T> {
    if (!this.isValidObjectId(id)) {
      throw new NotFoundException(`Invalid ${this.modelName} ID format`);
    }

    const entity = await this.model.findById(id).exec();
    if (!entity) {
      throw new NotFoundException(`${this.modelName} not found`);
    }
    return entity;
  }

  /**
   * Create entity với error handling
   */
  async create(createDto: Partial<T>): Promise<T> {
    try {
      const newEntity = new this.model(createDto);
      return await newEntity.save();
    } catch (error) {
      this.handleMongoError(error);
      throw error;
    }
  }

  /**
   * Update entity với validation
   */
  async update(id: string, updateDto: UpdateQuery<T>): Promise<T> {
    if (!this.isValidObjectId(id)) {
      throw new NotFoundException(`Invalid ${this.modelName} ID format`);
    }

    try {
      const updatedEntity = await this.model
        .findByIdAndUpdate(id, updateDto, { new: true, runValidators: true })
        .exec();

      if (!updatedEntity) {
        throw new NotFoundException(`${this.modelName} not found`);
      }
      return updatedEntity;
    } catch (error) {
      this.handleMongoError(error);
      throw error;
    }
  }

  /**
   * Delete entity
   */
  async delete(id: string): Promise<T> {
    if (!this.isValidObjectId(id)) {
      throw new NotFoundException(`Invalid ${this.modelName} ID format`);
    }

    const deletedEntity = await this.model.findByIdAndDelete(id).exec();
    if (!deletedEntity) {
      throw new NotFoundException(`${this.modelName} not found`);
    }
    return deletedEntity;
  }

  /**
   * Count documents
   */
  async count(filter?: FilterQuery<T>): Promise<number> {
    return this.model.countDocuments(filter || {}).exec();
  }

  /**
   * Find one với filter
   */
  async findOne(filter: FilterQuery<T>): Promise<T | null> {
    return this.model.findOne(filter).exec();
  }

  /**
   * Validate ObjectId format
   */
  protected isValidObjectId(id: string): boolean {
    return /^[0-9a-fA-F]{24}$/.test(id);
  }

  /**
   * Handle MongoDB specific errors
   */
  protected handleMongoError(error: any): void {
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0] || 'field';
      throw new ConflictException(`${field} already exists`);
    }
    // Re-throw if not a duplicate key error
  }
}

