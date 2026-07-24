import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { BaseRepository } from '../../common/repositories/base.repository';
import { CreateUserDto } from '../dto/create-user.dto';
import { User, UserDocument } from '../schemas/user.schema';
import { IUserRepository } from './user.repository.interface';

@Injectable()
export class UserRepository
    extends BaseRepository<UserDocument>
    implements IUserRepository {
    constructor(
        @InjectModel(User.name) userModel: Model<UserDocument>,
    ) {
        super(userModel);
    }

    async findByEmail(email: string): Promise<UserDocument | null> {
        return this.model.findOne({ email }).select('+password').exec();
    }

    async create(data: CreateUserDto): Promise<UserDocument> {
        return this.model.create(data);
    }

    async emailExists(email: string): Promise<boolean> {
        return this.exists({ email });
    }
}
