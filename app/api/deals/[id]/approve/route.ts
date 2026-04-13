import { z } from "zod";
import { dbFor, requireAdmin } from "@/lib/auth/session";
import { fail, handleError, ok } from "@/lib/api/response";

const approveSchema = z.object({
  admin_notes: z.string().nullable().optional(),
  updates: z
    .object({
      amount_paid: z.number().nonnegative().optional(),
      platform_fee: z.number().nonnegative().optional(),
      date_deal: z.string().optional(),
      date_payment: z.string().optional(),
      estimate_date_done: z.string().optional(),
      retainer_month: z.number().int().min(1).max(4).optional(),
      is_retainer: z.boolean().optional(),
      name: z.string().optional(),
    })
    .optional(),
});

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdmin();
    const { id } = await ctx.params;
    const body = approveSchema.parse(await req.json().catch(() => ({})));

    const client = dbFor(session);
    const { data, error } = await client
      .from("deals")
      .update({
        ...(body.updates ?? {}),
        status: "approved",
        admin_notes: body.admin_notes ?? null,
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
