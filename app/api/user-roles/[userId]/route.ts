import { z } from "zod";
import { PROJECT_NAME } from "@/lib/db";
import { publicDbFor, requireAdmin } from "@/lib/auth/session";
import { fail, handleError, ok } from "@/lib/api/response";

const updateSchema = z.object({
  role: z.enum(["admin", "marketer"]),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ userId: string }> },
) {
  try {
    const session = await requireAdmin();
    const { userId } = await ctx.params;
    const body = updateSchema.parse(await req.json());

    const pub = publicDbFor(session);
    const { data, error } = await pub
      .from("project_members")
      .update({ role: body.role })
      .eq("user_id", userId)
      .eq("project", PROJECT_NAME)
      .select()
      .single();

    if (error) return fail(error.message, 400);

    return ok({
      role: {
        id: String(data.idx),
        user_id: data.user_id,
        role: data.role,
        created_at: data.joined_at,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ userId: string }> },
) {
  try {
    const session = await requireAdmin();
    const { userId } = await ctx.params;

    if (userId === session.userId) {
      return fail("You cannot remove yourself from the project.", 400);
    }

    const pub = publicDbFor(session);
    const { error } = await pub
      .from("project_members")
      .delete()
      .eq("user_id", userId)
      .eq("project", PROJECT_NAME);

    if (error) return fail(error.message, 400);

    return ok({ removed: true });
  } catch (error) {
    return handleError(error);
  }
}
