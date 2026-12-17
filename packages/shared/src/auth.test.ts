import { describe, expect, it } from 'vitest';
import { loginSchema, registerSchema } from './auth';

describe('registerSchema', () => {
  const valid = {
    role: 'CANDIDATE',
    name: 'Hana Tesfaye',
    email: ' Hana@Example.com ',
    password: 'secret123',
  };

  it('accepts a valid sign-up and normalises the email', () => {
    const parsed = registerSchema.parse(valid);
    expect(parsed.email).toBe('hana@example.com');
    expect(parsed.locale).toBe('en');
  });

  it('rejects admin as a sign-up role', () => {
    expect(registerSchema.safeParse({ ...valid, role: 'ADMIN' }).success).toBe(false);
  });

  it('rejects weak passwords', () => {
    expect(registerSchema.safeParse({ ...valid, password: 'short1' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: 'lettersonly' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: '12345678' }).success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('requires a password', () => {
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
  });
});
