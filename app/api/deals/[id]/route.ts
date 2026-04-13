import { z } from "zod";
import { dbFor, requireSession } from "@/lib/auth/session";
import { fail, handleError, ok } from "@/lib/api/response";

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  date_deal: z.string().optional(),
  date_payment: z.string().optional(),
  estimate_date_done: z.string().optional(),
  amount_paid: z.number().nonnegative().optional(),
  platform_fee: z.number().nonnegative().optional(),
  retainer_month: z.number().int().min(1).max(4).optional(),
  is_retainer: z.boolean().optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
  admin_notes: z.string().nullable().optional(),
});

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;
    const body = updateSchema.parse(await req.json());

    if (session.role !== "admin" && body.status) {
      return fail("Only admins can change status.", 403);
    }

    const client = dbFor(session);
    let query = client.from("deals").update(body).eq("id", id);
    if (session.role !== "admin") {
      query = query.eq("user_id", session.userId);
    }

    const { data, error } = await query.select().single();
    if (error) return fail(error.message, 400);
    if (!data) return fail("Deal not found", 404);

    return ok({ deal: data });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession();
    const { id } = await ctx.params;

    const client = dbFor(session);
    let query = client.from("deals").delete().eq("id", id);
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
