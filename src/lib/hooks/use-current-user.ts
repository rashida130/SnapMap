"use client";

// useCurrentUser — Shared Contract, Section 8.2.
// Returns the signed-in user's Profile (or null) and updates on sign-in/sign-out.
// Backed by TanStack Query under qk.me(), so invalidating ["me"] (for example after
// updateProfile / uploadAvatar) refreshes every component that uses it.
// Needs the QueryClientProvider that P2 adds in src/app/providers.tsx.
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { sessionApi } from "@/lib/api";
import { qk } from "@/lib/query-keys";
import type { Profile } from "@/lib/types";

export function useCurrentUser(): { user: Profile | null; isLoading: boolean } {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: qk.me(),
    queryFn: async () => {
      const res = await sessionApi.getCurrentUser();
      if (!res.ok) throw new Error(res.error.message);
      return res.data;
    },
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    return sessionApi.onAuthChange(() => {
      void queryClient.invalidateQueries({ queryKey: qk.me() });
    });
  }, [queryClient]);

  return { user: query.data ?? null, isLoading: query.isPending };
}
