import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { MarketingClient } from "@/lib/db";
import type { Session } from "@/lib/auth/session";

export async function fetchDealsForSession(
  mkt: MarketingClient,
  pub: SupabaseClient,
  session: Session,
  opts: { pendingOnly?: boolean } = {},
) {
  let query = mkt
    .from("deals")
    .select("*")
    .order(opts.pendingOnly ? "created_at" : "date_payment", {
      ascending: false,
    });

  if (opts.pendingOnly) {
    query = query.eq("status", "pending");
  }

  // Non-admins can only see their own deals. Since there is no RLS, enforce here.
  if (session.role !== "admin") {
    query = query.eq("user_id", session.userId);
  }

  const { data: deals, error } = await query;
  if (error) throw error;

  const userIds = [...new Set((deals ?? []).map((d) => d.user_id))];
  if (userIds.length === 0) return [];

  const { data: users } = await pub
    .from("users_profile")
    .select("id, email")
    .in("id", userIds);

  const profileMap = new Map(
    (users ?? []).map((u) => [u.id as string, u.email as string]),
  );

  return (deals ?? []).map((deal) => ({
    ...deal,
    marketer_email: profileMap.get(deal.user_id),
  }));
}
