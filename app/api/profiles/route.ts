import { PROJECT_NAME } from "@/lib/db";
import { publicDbFor, requireSession } from "@/lib/auth/session";
import { handleError, ok } from "@/lib/api/response";

export async function GET() {
  try {
    const session = await requireSession();
    const pub = publicDbFor(session);

    const { data: members, error: membersError } = await pub
      .from("project_members")
      .select("user_id")
      .eq("project", PROJECT_NAME);
    if (membersError) throw membersError;

    const userIds = (members ?? []).map((m) => m.user_id as string);
    if (userIds.length === 0) {
      return ok({ profiles: [] });
    }

    const { data: users, error: usersError } = await pub
      .from("users_profile")
      .select("id, email")
      .in("id", userIds);
    if (usersError) throw usersError;

    const profiles = (users ?? [])
      .map((u) => ({ user_id: u.id as string, email: u.email as string }))
      .sort((a, b) => a.email.localeCompare(b.email));

    return ok({ profiles });
  } catch (error) {
    return handleError(error);
  }
}
