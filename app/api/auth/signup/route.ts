import { z } from "zod";
import { authClient } from "@/lib/db";
import { fail, handleError, ok } from "@/lib/api/response";

const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export async function POST(req: Request) {
  try {
    const body = signupSchema.parse(await req.json());

    const { data, error } = await authClient.auth.signUp({
      email: body.email,
      password: body.password,
    });

    if (error) {
      return fail(error.message, 400);
    }

    return ok({
      user: data.user ? { id: data.user.id, email: data.user.email } : null,
      needsEmailConfirm: !data.session,
    });
  } catch (error) {
    return handleError(error);
  }
}
