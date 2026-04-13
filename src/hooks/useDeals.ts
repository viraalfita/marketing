"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api-client";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";

export type Deal = Tables<"deals"> & {
  marketer_email?: string;
};
export type DealInsert = TablesInsert<"deals">;
export type DealUpdate = TablesUpdate<"deals">;
export type Correction = Tables<"corrections">;
export type CorrectionInsert = TablesInsert<"corrections">;

type Marketer = { user_id: string; email: string };

export function useDeals() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["deals", user?.id],
    queryFn: async () => {
      const data = await api.get<{ deals: Deal[] }>("/api/deals");
      return data.deals;
    },
    enabled: !!user,
  });
}

export function useMarketers() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["marketers"],
    queryFn: async () => {
      const data = await api.get<{ profiles: Marketer[] }>("/api/profiles");
      return data.profiles;
    },
    enabled: !!user,
  });
}

export function useAddDeal() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (
      deal: Omit<DealInsert, "user_id"> & { user_id?: string; isAdmin?: boolean },
    ) => {
      if (!user) throw new Error("Not authenticated");
      // `isAdmin` is decided server-side from the session; strip it from the payload.
      const { isAdmin: _isAdmin, ...dealData } = deal;
      const data = await api.post<{ deal: Deal }>("/api/deals", dealData);
      return data.deal;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["deals"] });
    },
  });
}

export function useUpdateDeal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, ...updates }: DealUpdate & { id: string }) => {
      const data = await api.patch<{ deal: Deal }>(`/api/deals/${id}`, updates);
      return data.deal;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["deals"] });
    },
  });
}

export function useDeleteDeal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/deals/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["deals"] });
    },
  });
}

export function useCorrections() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["corrections", user?.id],
    queryFn: async () => {
      const data = await api.get<{ corrections: Correction[] }>("/api/corrections");
      return data.corrections;
    },
    enabled: !!user,
  });
}

export function useAddCorrection() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  return useMutation({
    mutationFn: async (correction: Omit<CorrectionInsert, "user_id">) => {
      if (!user) throw new Error("Not authenticated");
      const data = await api.post<{ correction: Correction }>(
        "/api/corrections",
        correction,
      );
      return data.correction;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["corrections"] });
    },
  });
}

export function useDeleteCorrection() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/api/corrections/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["corrections"] });
    },
  });
}

export function usePendingDeals() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["deals", "pending"],
    queryFn: async () => {
      const data = await api.get<{ deals: Deal[] }>("/api/deals/pending");
      return data.deals;
    },
    enabled: !!user,
  });
}

export function useApproveDeal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      admin_notes,
      updates,
    }: {
      id: string;
      admin_notes?: string;
      updates?: Partial<DealUpdate>;
    }) => {
      const data = await api.post<{ deal: Deal }>(`/api/deals/${id}/approve`, {
        admin_notes: admin_notes ?? null,
        updates,
      });
      return data.deal;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["deals"] });
    },
  });
}

export function useRejectDeal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, admin_notes }: { id: string; admin_notes: string }) => {
      const data = await api.post<{ deal: Deal }>(`/api/deals/${id}/reject`, {
        admin_notes,
      });
      return data.deal;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["deals"] });
    },
  });
}
