import { createZodDto } from 'nestjs-zod';
import { registerApiSchema } from '@repo/validators';

export class RegisterDto extends createZodDto(registerApiSchema) { }