import type { ZodError } from 'zod';
import { ApiRequestError } from './api';

/** First error message per field, from client-side validation. */
export function fieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.');
    out[key] ??= issue.message;
  }
  return out;
}

/** Turns an API failure into field errors + a top-level message key or text. */
export function apiErrorState(err: unknown): { fields: Record<string, string>; message: string } {
  if (err instanceof ApiRequestError) {
    if (err.code === 'NETWORK') return { fields: {}, message: 'errors.network' };
    const hasFields = Object.keys(err.fields).length > 0;
    return { fields: err.fields, message: hasFields && err.code === 'VALIDATION_ERROR' ? '' : err.message };
  }
  return { fields: {}, message: 'errors.generic' };
}

/** Only allow redirects to our own pages (prevents open-redirect via ?next=). */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return null;
  return next;
}
