import { PROJECT_NAME } from "@/lib/db";
import { dbFor, publicDbFor, requireAdmin } from "@/lib/auth/session";
import { fail, handleError, ok } from "@/lib/api/response";
import { z } from "zod";

export async function GET() {
  try {
    const session = await requireAdmin();
    const pub = publicDbFor(session);

    // All marketing project members
    const { data: members, error: membersError } = await pub
      .from("project_members")
      .select("*")
      .eq("project", PROJECT_NAME)
      .order("joined_at", { ascending: false });
    if (membersError) throw membersError;

    // All users_profile for email lookup
    const { data: allUsers, error: usersError } = await pub
      .from("users_profile")
      .select("id, email");
    if (usersError) throw usersError;

    const profileMap = new Map(
      (allUsers ?? []).map((u) => [u.id as string, u.email as string]),
    );

    // Marketing members (assigned users)
    const assigned = (members ?? []).map((row) => ({
      id: String(row.idx ?? row.id ?? ""),
      user_id: row.user_id as string,
      role: row.role as string,
      created_at: (row.joined_at ?? row.created_at ?? "") as string,
      email: profileMap.get(row.user_id as string) ?? "Unknown",
    }));

    // Available users (in users_profile but NOT in marketing project)
    const assignedIds = new Set(assigned.map((a) => a.user_id));
    const available = (allUsers ?? [])
      .filter((u) => !assignedIds.has(u.id as string))
      .map((u) => ({ user_id: u.id as string, email: u.email as string }))
      .sort((a, b) => a.email.localeCompare(b.email));

    return ok({ users: assigned, available });
  } catch (error) {
    return handleError(error);
  }
}

const addSchema = z.object({
  user_id: z.string().uuid(),
  role: z.enum(["admin", "marketer"]).default("marketer"),
});

export async function POST(req: Request) {
  try {
    const session = await requireAdmin();
    const body = addSchema.parse(await req.json());

    const pub = publicDbFor(session);

    const { error } = await pub
      .from("project_members")
      .upsert(
        { user_id: body.user_id, project: PROJECT_NAME, role: body.role },
        { onConflict: "user_id,project" },
      );
    if (error) return fail(error.message, 400);

    return ok({ added: true });
  } catch (error) {
    return handleError(error);
  }
}
