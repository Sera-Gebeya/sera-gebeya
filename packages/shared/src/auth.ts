import { z } from 'zod';

/** Roles a person can sign up as. Admins are created by seed/CLI only, never through sign-up. */
export const SIGNUP_ROLES = ['CANDIDATE', 'EMPLOYER'] as const;
export const ROLES = ['CANDIDATE', 'EMPLOYER', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];
export type SignupRole = (typeof SIGNUP_ROLES)[number];

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'Email is required')
  .max(254)
  .email('Enter a valid email address');

const password = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
  .max(PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters`)
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

export const registerSchema = z.object({
  role: z.enum(SIGNUP_ROLES),
  name: z.string().trim().min(2, 'Enter your full name').max(120),
  email,
  password,
  locale: z.enum(['en', 'am']).default('en'),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(PASSWORD_MAX),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const verifyEmailSchema = z.object({
  token: z.string().min(20).max(200),
});

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** What the API returns for the signed-in user. Never includes the password hash. */
export interface UserDto {
  id: string;
  email: string;
  name: string;
  role: Role;
  emailVerified: boolean;
  locale: 'en' | 'am';
  createdAt: string;
}

/** Shape of every error the API returns. */
export interface ApiError {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
}
