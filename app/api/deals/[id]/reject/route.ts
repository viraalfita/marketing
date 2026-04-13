import { z } from "zod";
import { dbFor, requireAdmin } from "@/lib/auth/session";
import { fail, handleError, ok } from "@/lib/api/response";

const rejectSchema = z.object({
  admin_notes: z.string().min(1),
});

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdmin();
    const { id } = await ctx.params;
    const body = rejectSchema.parse(await req.json());

    const client = dbFor(session);
    const { data, error } = await client
      .from("deals")
      .update({
        status: "rejected",
        admin_notes: body.admin_notes,
        reviewed_at: new Date().toISOString(),
        reviewed_by: session.userId,
      })
      .eq("id", id)
      .select()
      .single();

    if (error) return fail(error.message, 400);

    return ok({ deal: data });
  } catch (error) {
    return handleError(error);
  }
}
