import { z } from 'zod';

// ─── Login ───────────────────────────────────────────────────────────────────
export const loginSchema = z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
});
export type LoginDto = z.infer<typeof loginSchema>;

// ─── Register ────────────────────────────────────────────────────────────────
const registerBaseSchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: z.string().email('Invalid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string(),
});

// API schema (backend)
export const registerApiSchema = registerBaseSchema.omit({ confirmPassword: true });
export type RegisterApiDto = z.infer<typeof registerApiSchema>;
// Full schema (frontend form)
export const registerSchema = registerBaseSchema.refine(
    (data) => data.password === data.confirmPassword,
    {
        message: "Passwords don't match",
        path: ['confirmPassword'],
    }
);
export type RegisterDto = z.infer<typeof registerSchema>;


// ─── Response shapes ─────────────────────────────────────────────────────────
export const authTokensSchema = z.object({
    accessToken: z.string(),
});
export type AuthTokens = z.infer<typeof authTokensSchema>;

export const userProfileSchema = z.object({
    id: z.string(),
    name: z.string(),
    email: z.string().email(),
    createdAt: z.string(),
});
export type UserProfile = z.infer<typeof userProfileSchema>;