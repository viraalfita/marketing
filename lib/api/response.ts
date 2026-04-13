import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth/session";

export function ok<T extends object>(data: T, init?: ResponseInit) {
  return NextResponse.json({ success: true, ...data }, init);
}

export function fail(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export function handleError(error: unknown) {
  if (error instanceof UnauthorizedError) {
    return fail(error.message, 401);
  }
  if (error instanceof ForbiddenError) {
    return fail(error.message, 403);
  }
  if (error instanceof ZodError) {
    return fail("Invalid request body", 400, { issues: error.issues });
  }

  // Supabase/PostgREST errors are plain objects with message/details/hint/code.
  // Dump every property (including non-enumerable ones) so dev-time failures are debuggable.
  const allProps =
    error && typeof error === "object"
      ? Object.fromEntries(
          Object.getOwnPropertyNames(error).map((k) => [k, (error as Record<string, unknown>)[k]]),
        )
      : error;
  console.error("API error:", allProps);

  const message =
    error instanceof Error && process.env.NODE_ENV !== "production"
      ? error.message
      : "Internal server error";
  return fail(message, 500);
}
