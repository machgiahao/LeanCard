import { Controller } from '@nestjs/common';
import { UsersService } from './users.service';

// UsersController hiện chưa expose endpoint nào ra ngoài.
// User management (GET /auth/me, v.v.) sẽ được thêm ở đây sau khi
// JWT Guard và CurrentUser decorator được setup.
@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) { }
}
