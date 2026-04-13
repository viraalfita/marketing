import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    "Missing Supabase env vars. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
  );
}

export const supabaseUrl = SUPABASE_URL;
export const supabaseAnonKey = SUPABASE_ANON_KEY;

/** Project identifier used in `public.project_members.project`. */
export const PROJECT_NAME = "marketing";

const baseAuthOptions = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
};

export type MarketingClient = SupabaseClient<Database, "marketing">;

/**
 * Build a Supabase client for the `marketing` schema.
 * If `accessToken` is provided, the client forwards it on every request so
 * PostgREST runs queries under that user's identity and Row Level Security
 * applies per-row. Without a token, the client acts as the anonymous role.
 */
export function createDbClient(accessToken?: string): MarketingClient {
  return createClient<Database, "marketing">(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    auth: baseAuthOptions,
    db: { schema: "marketing" },
    global: accessToken
      ? {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      : undefined,
  });
}

/** Anonymous client without schema override — used for auth/signup and public RPCs on default schema. */
export function createAuthClient() {
  return createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    auth: baseAuthOptions,
  });
}

/**
 * Client for the `public` schema (e.g. `public.users_profile`).
 * Forwards the caller's JWT so cross-schema reads respect the user's grants.
 */
export function createPublicClient(accessToken?: string) {
  return createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!, {
    auth: baseAuthOptions,
    global: accessToken
      ? {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      : undefined,
  });
}

export const authClient = createAuthClient();
export const anonDb = createDbClient();
