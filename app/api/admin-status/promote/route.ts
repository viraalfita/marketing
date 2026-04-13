import { z } from "zod";
import { PROJECT_NAME } from "@/lib/db";
import { publicDbFor, requireSession } from "@/lib/auth/session";
import { fail, handleError, ok } from "@/lib/api/response";

const promoteSchema = z.object({
  userId: z.string().uuid(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = promoteSchema.parse(await req.json());

    if (body.userId !== session.userId) {
      return fail("You can only promote yourself as the first admin.", 403);
    }

    const pub = publicDbFor(session);

    const { count, error: countError } = await pub
      .from("project_members")
      .select("idx", { count: "exact", head: true })
      .eq("project", PROJECT_NAME)
      .eq("role", "admin");
    if (countError) throw countError;

    if ((count ?? 0) > 0) {
      return ok({ promoted: false });
    }

    const { error: upsertError } = await pub
      .from("project_members")
      .upsert(
        { user_id: body.userId, project: PROJECT_NAME, role: "admin" },
        { onConflict: "user_id,project" },
      );
    if (upsertError) throw upsertError;

    return ok({ promoted: true });
  } catch (error) {
    return handleError(error);
  }
}
