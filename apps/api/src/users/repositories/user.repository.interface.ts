import type { IBaseRepository } from '../../common/repositories/base.repository.interface';
import type { CreateUserDto } from '../dto/create-user.dto';
import type { UserDocument } from '../schemas/user.schema';

export interface IUserRepository extends IBaseRepository<UserDocument> {
    findByEmail(email: string): Promise<UserDocument | null>;
    create(data: CreateUserDto): Promise<UserDocument>;
    emailExists(email: string): Promise<boolean>;
}

export const USER_REPOSITORY = Symbol('IUserRepository');
