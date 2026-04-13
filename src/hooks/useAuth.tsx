"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiClientError } from "@/lib/api-client";

export type AppRole = "admin" | "marketer";

export interface SessionUser {
  id: string;
  email: string;
}

interface AuthContextType {
  user: SessionUser | null;
  role: AppRole | null;
  loading: boolean;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

type MeResponse = {
  user: SessionUser | null;
  role: AppRole | null;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [role, setRole] = useState<AppRole | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();

  const loadSession = async () => {
    try {
      const data = await api.get<MeResponse>("/api/auth/me");
      setUser(data.user);
      setRole(data.role);
    } catch {
      setUser(null);
      setRole(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signUp = async (email: string, password: string) => {
    try {
      await api.post("/api/auth/signup", { email, password });
      return { error: null };
    } catch (error) {
      return {
        error: error instanceof Error ? error : new Error("Signup failed"),
      };
    }
  };

  const signIn = async (email: string, password: string) => {
    try {
      const data = await api.post<{
        user: SessionUser;
        role: AppRole;
      }>("/api/auth/login", { email, password });
      setUser(data.user);
      setRole(data.role);
      queryClient.invalidateQueries();
      return { error: null };
    } catch (error) {
      const message =
        error instanceof ApiClientError ? error.message : "Sign in failed";
      return { error: new Error(message) };
    }
  };

  const signOut = async () => {
    try {
      await api.post("/api/auth/logout");
    } finally {
      setUser(null);
      setRole(null);
      queryClient.clear();
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, role, loading, signUp, signIn, signOut, refresh: loadSession }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
