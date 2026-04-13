import { dbFor, publicDbFor, requireSession } from "@/lib/auth/session";
import { fetchDealsForSession } from "@/lib/api/deals";
import { handleError, ok } from "@/lib/api/response";

export async function GET() {
  try {
    const session = await requireSession();
    const deals = await fetchDealsForSession(
      dbFor(session),
      publicDbFor(session),
      session,
      { pendingOnly: true },
    );
    return ok({ deals });
  } catch (error) {
    return handleError(error);
  }
}
