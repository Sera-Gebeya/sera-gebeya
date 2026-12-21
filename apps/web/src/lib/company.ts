import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminCompany,
  CompanyInput,
  OwnCompany,
  PublicCompany,
  PublicListing,
  VerificationStatus,
} from '@sera/shared';
import { api } from './api';

const OWN_KEY = ['employer', 'company'] as const;

/** The logged-in employer's company, or null if they haven't set one up. */
export function useOwnCompany() {
  return useQuery({
    queryKey: OWN_KEY,
    queryFn: async () => (await api<{ company: OwnCompany | null }>('/employer/company')).company,
  });
}

export function useCreateCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CompanyInput) => api<{ company: OwnCompany }>('/employer/company', { body: input }),
    onSuccess: ({ company }) => qc.setQueryData(OWN_KEY, company),
  });
}

export function useUpdateCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CompanyInput) =>
      api<{ company: OwnCompany; backToReview: boolean }>('/employer/company', {
        method: 'PATCH',
        body: input,
      }),
    onSuccess: ({ company }) => qc.setQueryData(OWN_KEY, company),
  });
}

export function useAdminCompanies(status: VerificationStatus) {
  return useQuery({
    queryKey: ['admin', 'companies', status],
    queryFn: async () =>
      (await api<{ companies: AdminCompany[] }>(`/admin/companies?status=${status}`)).companies,
  });
}

export function useDecideCompany() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, decision, reason }: { id: string; decision: 'approve' | 'reject'; reason?: string }) =>
      api<{ company: OwnCompany }>(`/admin/companies/${id}/${decision}`, {
        body: decision === 'reject' ? { reason } : {},
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}

export function usePublicCompany(slug: string) {
  return useQuery({
    queryKey: ['companies', slug],
    queryFn: () =>
      api<{ company: PublicCompany; listings: PublicListing[] }>(`/companies/${encodeURIComponent(slug)}`),
    retry: false,
  });
}
