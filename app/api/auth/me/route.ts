import { getCurrentSession } from "@/lib/auth/session";
import { handleError, ok } from "@/lib/api/response";

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      return ok({ user: null, role: null });
    }
    return ok({
      user: { id: session.userId, email: session.email },
      role: session.role,
    });
  } catch (error) {
    return handleError(error);
  }
}
