import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ListingInput, OwnListing, PublicListingDetail, SkillOption } from '@sera/shared';
import { api } from './api';

const LIST_KEY = ['employer', 'listings'] as const;

export function useOwnListings() {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: async () => (await api<{ listings: OwnListing[] }>('/employer/listings')).listings,
  });
}

export function useOwnListing(id: string | undefined) {
  return useQuery({
    queryKey: [...LIST_KEY, id],
    queryFn: async () => (await api<{ listing: OwnListing }>(`/employer/listings/${id}`)).listing,
    enabled: Boolean(id),
    retry: false,
  });
}

function useListingMutation<T>(fn: (vars: T) => Promise<{ listing: OwnListing }>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: ({ listing }) => {
      qc.setQueryData([...LIST_KEY, listing.id], listing);
      void qc.invalidateQueries({ queryKey: LIST_KEY, exact: true });
      void qc.invalidateQueries({ queryKey: ['listings'] });
    },
  });
}

export const useCreateListing = () =>
  useListingMutation(({ listing, publish }: { listing: ListingInput; publish: boolean }) =>
    api<{ listing: OwnListing }>('/employer/listings', { body: { listing, publish } }),
  );

export const useUpdateListing = () =>
  useListingMutation(({ id, listing }: { id: string; listing: ListingInput }) =>
    api<{ listing: OwnListing }>(`/employer/listings/${id}`, { method: 'PATCH', body: listing }),
  );

export const usePublishListing = () =>
  useListingMutation((id: string) =>
    api<{ listing: OwnListing }>(`/employer/listings/${id}/publish`, { body: {} }),
  );

export const useCloseListing = () =>
  useListingMutation((id: string) =>
    api<{ listing: OwnListing }>(`/employer/listings/${id}/close`, { body: {} }),
  );

export function useSkillSearch(q: string) {
  return useQuery({
    queryKey: ['skills', q],
    queryFn: async () => (await api<{ skills: SkillOption[] }>(`/skills?q=${encodeURIComponent(q)}`)).skills,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  });
}

export function usePublicListing(id: string) {
  return useQuery({
    queryKey: ['listings', 'detail', id],
    queryFn: async () =>
      (await api<{ listing: PublicListingDetail }>(`/listings/${encodeURIComponent(id)}`)).listing,
    retry: false,
  });
}
