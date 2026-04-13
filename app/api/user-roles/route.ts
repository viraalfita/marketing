import { PROJECT_NAME } from "@/lib/db";
import { publicDbFor, requireAdmin } from "@/lib/auth/session";
import { handleError, ok } from "@/lib/api/response";

export async function GET() {
  try {
    const session = await requireAdmin();
    const pub = publicDbFor(session);

    const { data: members, error: membersError } = await pub
      .from("project_members")
      .select("idx, user_id, role, joined_at")
      .eq("project", PROJECT_NAME)
      .order("joined_at", { ascending: false });
    if (membersError) throw membersError;

    const userIds = (members ?? []).map((m) => m.user_id as string);
    let profileMap = new Map<string, string>();
    if (userIds.length > 0) {
      const { data: users, error: usersError } = await pub
        .from("users_profile")
        .select("id, email")
        .in("id", userIds);
      if (usersError) throw usersError;
      profileMap = new Map(
        (users ?? []).map((u) => [u.id as string, u.email as string]),
      );
    }

    const payload = (members ?? []).map((row) => ({
      id: String(row.idx),
      user_id: row.user_id as string,
      role: row.role as string,
      created_at: row.joined_at as string,
      email: profileMap.get(row.user_id as string) ?? "Unknown",
    }));

    return ok({ users: payload });
  } catch (error) {
    return handleError(error);
  }
}
