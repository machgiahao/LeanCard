import { Model } from 'mongoose';
import { IBaseRepository } from './base.repository.interface';

export abstract class BaseRepository<TDocument>
    implements IBaseRepository<TDocument> {
    constructor(protected readonly model: Model<TDocument>) { }

    async findById(id: string): Promise<TDocument | null> {
        return this.model.findById(id).exec();
    }

    async findOne(filter: Partial<TDocument>): Promise<TDocument | null> {
        return this.model.findOne(filter).exec();
    }

    async findAll(filter: Partial<TDocument> = {}): Promise<TDocument[]> {
        return this.model.find(filter).exec();
    }

    async create(data: Partial<TDocument>): Promise<TDocument> {
        return this.model.create(data);
    }

    async updateById(
        id: string,
        data: Partial<TDocument>,
    ): Promise<TDocument | null> {
        return this.model
            .findByIdAndUpdate(id, data, { new: true })
            .exec();
    }

    async deleteById(id: string): Promise<boolean> {
        const result = await this.model.findByIdAndDelete(id).exec();
        return result !== null;
    }

    async exists(filter: Partial<TDocument>): Promise<boolean> {
        return !!(await this.model.exists(filter));
    }
}
