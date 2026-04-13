import { cookies } from "next/headers";
import { z } from "zod";
import { PROJECT_NAME, authClient, createPublicClient } from "@/lib/db";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  ROLE_COOKIE,
  type AppRole,
} from "@/lib/auth/session";
import { fail, handleError, ok } from "@/lib/api/response";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const { email, password } = loginSchema.parse(await req.json());

    const { data, error } = await authClient.auth.signInWithPassword({
      email,
      password,
    });
    if (error || !data.session || !data.user) {
      return fail(error?.message ?? "Invalid credentials", 401);
    }

    let role: AppRole = "marketer";
    try {
      const pub = createPublicClient(data.session.access_token);
      // Ensure the user has a project_members row for this project.
      // First user in wins; later logins keep whatever role was assigned.
      await pub.from("project_members").upsert(
        {
          user_id: data.user.id,
          project: PROJECT_NAME,
          role: "marketer",
        },
        { onConflict: "user_id,project", ignoreDuplicates: true },
      );

      const { data: existing } = await pub
        .from("project_members")
        .select("role")
        .eq("user_id", data.user.id)
        .eq("project", PROJECT_NAME)
        .maybeSingle();
      if (existing?.role) role = existing.role as AppRole;
    } catch {
      // Role lookup/upsert failure falls back to marketer.
    }

    const store = await cookies();
    const cookieOpts = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax" as const,
      path: "/",
    };
    store.set(ACCESS_TOKEN_COOKIE, data.session.access_token, {
      ...cookieOpts,
      maxAge: data.session.expires_in,
    });
    store.set(REFRESH_TOKEN_COOKIE, data.session.refresh_token, {
      ...cookieOpts,
      maxAge: 60 * 60 * 24 * 30,
    });
    store.set(ROLE_COOKIE, role, {
      ...cookieOpts,
      httpOnly: false,
      maxAge: 60 * 60 * 24 * 30,
    });

    return ok({
      user: {
        id: data.user.id,
        email: data.user.email,
      },
      role,
    });
  } catch (error) {
    return handleError(error);
  }
}
