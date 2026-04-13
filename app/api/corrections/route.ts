import { z } from "zod";
import { dbFor, requireSession } from "@/lib/auth/session";
import { fail, handleError, ok } from "@/lib/api/response";

const createSchema = z.object({
  deal_id: z.string().uuid().nullable().optional(),
  deal_name: z.string().min(1),
  amount: z.number().nonnegative(),
  reason: z.string().min(1),
  date: z.string().optional(),
});

export async function GET() {
  try {
    const session = await requireSession();
    const client = dbFor(session);

    let query = client
      .from("corrections")
      .select("*")
      .order("date", { ascending: false });
    if (session.role !== "admin") {
      query = query.eq("user_id", session.userId);
    }

    const { data, error } = await query;
    if (error) throw error;

    return ok({ corrections: data ?? [] });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = createSchema.parse(await req.json());
    const client = dbFor(session);

    const { data, error } = await client
      .from("corrections")
      .insert({
        user_id: session.userId,
        deal_id: body.deal_id ?? null,
        deal_name: body.deal_name,
        amount: body.amount,
        reason: body.reason,
        ...(body.date ? { date: body.date } : {}),
      })
      .select()
      .single();

    if (error) return fail(error.message, 400);

    return ok({ correction: data });
  } catch (error) {
    return handleError(error);
  }
}
