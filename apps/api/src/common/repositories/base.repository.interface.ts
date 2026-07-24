
export interface IBaseRepository<TDocument> {
    findById(id: string): Promise<TDocument | null>;
    findOne(filter: Partial<TDocument>): Promise<TDocument | null>;
    findAll(filter?: Partial<TDocument>): Promise<TDocument[]>;
    create(data: Partial<TDocument>): Promise<TDocument>;
    updateById(id: string, data: Partial<TDocument>): Promise<TDocument | null>;
    deleteById(id: string): Promise<boolean>;
    exists(filter: Partial<TDocument>): Promise<boolean>;
}