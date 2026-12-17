import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { LoginInput, RegisterInput, Role, UserDto } from '@sera/shared';
import { api, ApiRequestError } from './api';

export const ME_KEY = ['auth', 'me'] as const;

export async function fetchMe(): Promise<UserDto | null> {
  try {
    const { user } = await api<{ user: UserDto }>('/auth/me');
    return user;
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 401) return null;
    throw err;
  }
}

/** The signed-in user, or null. */
export function useMe() {
  return useQuery({ queryKey: ME_KEY, queryFn: fetchMe, staleTime: 60_000, retry: false });
}

/**
 * Reloads the signed-in user after something changed on the server.
 * Cancels any request already in flight first: it may have started before the change
 * and would otherwise overwrite the fresh data with stale data.
 */
export async function reloadMe(qc: QueryClient): Promise<void> {
  await qc.cancelQueries({ queryKey: ME_KEY });
  await qc.fetchQuery({ queryKey: ME_KEY, queryFn: fetchMe, staleTime: 0 });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: LoginInput) => api<{ user: UserDto }>('/auth/login', { body: input }),
    onSuccess: ({ user }) => qc.setQueryData(ME_KEY, user),
  });
}

export function useRegister() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RegisterInput) => api<{ user: UserDto }>('/auth/register', { body: input }),
    onSuccess: ({ user }) => qc.setQueryData(ME_KEY, user),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/auth/logout', { method: 'POST' }),
    onSettled: () => {
      qc.setQueryData(ME_KEY, null);
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'auth' });
    },
  });
}

/** Where each role lands after logging in. */
export function homeFor(role: Role): string {
  return { CANDIDATE: '/candidate', EMPLOYER: '/employer', ADMIN: '/admin' }[role];
}
