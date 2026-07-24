import { Inject, Injectable } from '@nestjs/common';
import type { IUserRepository } from './repositories/user.repository.interface';
import { USER_REPOSITORY } from './repositories/user.repository.interface';
import { CreateUserDto } from './dto/create-user.dto';
import { UserDocument } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepo: IUserRepository,
  ) { }

  findByEmail(email: string): Promise<UserDocument | null> {
    return this.userRepo.findByEmail(email);
  }

  create(data: CreateUserDto): Promise<UserDocument> {
    return this.userRepo.create(data);
  }

  emailExists(email: string): Promise<boolean> {
    return this.userRepo.emailExists(email);
  }
}
