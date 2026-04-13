import { dbFor, requireSession } from "@/lib/auth/session";
import { fail, handleError, ok } from "@/lib/api/response";

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    const client = dbFor(session);

    let query = client.from("corrections").delete().eq("id", id);
    if (session.role !== "admin") {
      query = query.eq("user_id", session.userId);
    }

    const { error } = await query;
    if (error) return fail(error.message, 400);

    return ok({});
  } catch (error) {
    return handleError(error);
  }
}
