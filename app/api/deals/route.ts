import { z } from "zod";
import { dbFor, publicDbFor, requireSession } from "@/lib/auth/session";
import { fetchDealsForSession } from "@/lib/api/deals";
import { fail, handleError, ok } from "@/lib/api/response";

const createSchema = z.object({
  name: z.string().min(1),
  date_deal: z.string(),
  date_payment: z.string(),
  estimate_date_done: z.string(),
  amount_paid: z.number().nonnegative().default(0),
  platform_fee: z.number().nonnegative().default(0),
  retainer_month: z.number().int().min(1).max(4).default(1),
  is_retainer: z.boolean().default(false),
  user_id: z.string().uuid().optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    const deals = await fetchDealsForSession(
      dbFor(session),
      publicDbFor(session),
      session,
    );
    return ok({ deals });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = createSchema.parse(await req.json());

    const isAdmin = session.role === "admin";
    const targetUserId = body.user_id ?? session.userId;

    if (!isAdmin && body.user_id && body.user_id !== session.userId) {
      return fail("You can only create deals for yourself.", 403);
    }

    const status = isAdmin ? "approved" : "pending";

    const client = dbFor(session);
    const { data, error } = await client
      .from("deals")
      .insert({
        name: body.name,
        date_deal: body.date_deal,
        date_payment: body.date_payment,
        estimate_date_done: body.estimate_date_done,
        amount_paid: body.amount_paid,
        platform_fee: body.platform_fee,
        retainer_month: body.retainer_month,
        is_retainer: body.is_retainer,
        user_id: targetUserId,
        status,
      })
      .select()
      .single();

    if (error) return fail(error.message, 400);

    return ok({ deal: data });
  } catch (error) {
    return handleError(error);
  }
}
