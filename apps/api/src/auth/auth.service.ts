import {
    ConflictException,
    Injectable,
    UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { LoginDto, RegisterApiDto } from '@repo/validators';
import { UsersService } from '../users/users.service';
import { CreateUserDto } from '../users/dto/create-user.dto';

@Injectable()
export class AuthService {
    constructor(
        private readonly usersService: UsersService,
        private readonly jwtService: JwtService,
    ) { }

    async register(dto: RegisterApiDto) {
        // 1. Kiểm tra email đã tồn tại
        if (await this.usersService.emailExists(dto.email)) {
            throw new ConflictException('Email already in use');
        }

        // 2. Hash password
        const hashed = await bcrypt.hash(dto.password, 10);

        // 3. Tạo user
        const createDto: CreateUserDto = {
            name: dto.name,
            email: dto.email,
            password: hashed,
        };
        const user = await this.usersService.create(createDto);

        // 4. Trả về access token ngay sau khi register
        return this.signToken(user.id as string, user.email);
    }

    async login(dto: LoginDto) {
        // 1. Tìm user (bao gồm password field)
        const user = await this.usersService.findByEmail(dto.email);
        if (!user) {
            throw new UnauthorizedException('Invalid credentials');
        }

        // 2. Verify password
        const valid = await bcrypt.compare(dto.password, user.password);
        if (!valid) {
            throw new UnauthorizedException('Invalid credentials');
        }

        // 3. Issue token
        return this.signToken(user.id as string, user.email);
    }

    private signToken(userId: string, email: string) {
        const payload = { sub: userId, email };
        return {
            accessToken: this.jwtService.sign(payload),
        };
    }
}
