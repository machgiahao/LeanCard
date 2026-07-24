import { createZodDto } from 'nestjs-zod';
import { loginSchema } from '@repo/validators';
export class LoginDto extends createZodDto(loginSchema) { }