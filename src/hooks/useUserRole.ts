"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./useAuth";
import { api } from "@/lib/api-client";

export type AppRole = "admin" | "marketer";

interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export interface UserWithProfile {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
  email: string;
}

export function useUserRole() {
  const { user, role, loading } = useAuth();

  return {
    data: user && role ? ({ role } as { role: AppRole }) : null,
    isLoading: loading,
    refetch: async () => {
      // Session state is owned by AuthProvider; downstream components call refresh via useAuth.
    },
  };
}

export function useHasAnyAdmin() {
  return useQuery({
    queryKey: ["admin-status"],
    queryFn: async () => {
      try {
        const data = await api.get<{ hasAnyAdmin: boolean }>("/api/admin-status");
        return data.hasAnyAdmin;
      } catch (error) {
        console.error("Error checking for admins:", error);
        return true;
      }
    },
  });
}

export function usePromoteToFirstAdmin() {
  const queryClient = useQueryClient();
  const { refresh } = useAuth();

  return useMutation({
    mutationFn: async (userId: string) => {
      const data = await api.post<{ promoted: boolean }>(
        "/api/admin-status/promote",
        { userId },
      );
      return data.promoted;
    },
    onSuccess: async () => {
      await refresh();
      queryClient.invalidateQueries({ queryKey: ["admin-status"] });
      queryClient.invalidateQueries({ queryKey: ["all-users-roles"] });
    },
  });
}

export interface AvailableUser {
  user_id: string;
  email: string;
}

export function useAllUsersWithRoles() {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["all-users-roles"],
    queryFn: async () => {
      const data = await api.get<{
        users: UserWithProfile[];
        available: AvailableUser[];
      }>("/api/user-roles");
      return data;
    },
    enabled: !!user,
  });
}

export function useAddUserToProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      userId,
      role,
    }: {
      userId: string;
      role: AppRole;
    }) => {
      await api.post("/api/user-roles", { user_id: userId, role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-users-roles"] });
      queryClient.invalidateQueries({ queryKey: ["marketers"] });
    },
  });
}

export function useRemoveUserFromProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userId: string) => {
      await api.delete(`/api/user-roles/${userId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-users-roles"] });
      queryClient.invalidateQueries({ queryKey: ["marketers"] });
    },
  });
}

export function useUpdateUserRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      userId,
      newRole,
    }: {
      userId: string;
      newRole: AppRole;
    }) => {
      const data = await api.patch<{ role: UserRole }>(
        `/api/user-roles/${userId}`,
        { role: newRole },
      );
      return data.role;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["all-users-roles"] });
    },
  });
}
