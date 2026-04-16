import "server-only";
import { cookies } from "next/headers";
import {
  PROJECT_NAME,
  createDbClient,
  createPublicClient,
  type MarketingClient,
} from "@/lib/db";

export const ACCESS_TOKEN_COOKIE = "sb-access-token";
export const REFRESH_TOKEN_COOKIE = "sb-refresh-token";
export const ROLE_COOKIE = "mrktelx-role";

export type AppRole = "admin" | "marketer";

export interface Session {
  userId: string;
  email: string;
  role: AppRole;
  accessToken: string;
}

interface JwtPayload {
  sub?: string;
  email?: string;
  exp?: number;
  aud?: string;
  role?: string;
}

function decodeJwt(token: string): JwtPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const json = Buffer.from(parts[1], "base64url").toString("utf-8");
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<Session | null> {
  const store = await cookies();
  const accessToken = store.get(ACCESS_TOKEN_COOKIE)?.value;
  if (!accessToken) return null;

  const payload = decodeJwt(accessToken);
  if (!payload || !payload.sub) return null;

  if (typeof payload.exp === "number" && payload.exp * 1000 < Date.now() - 5000) {
    return null;
  }

  try {
    const pub = createPublicClient(accessToken);
    const { data } = await pub
      .from("project_members")
      .select("role")
      .eq("user_id", payload.sub)
      .eq("project", PROJECT_NAME)
      .maybeSingle();

    // User not in project_members → session invalid (removed or never added).
    if (!data) return null;

    return {
      userId: payload.sub,
      email: payload.email ?? "",
      role: (data.role ?? "marketer") as AppRole,
      accessToken,
    };
  } catch {
    // Transient DB error — allow session with default role so app doesn't break.
    return {
      userId: payload.sub,
      email: payload.email ?? "",
      role: "marketer" as AppRole,
      accessToken,
    };
  }
}

/** Build a schema-scoped client authenticated as the given session. */
export function dbFor(session: Session): MarketingClient {
  return createDbClient(session.accessToken);
}

/** Build a `public` schema client authenticated as the given session. */
export function publicDbFor(session: Session) {
  return createPublicClient(session.accessToken);
}

export async function requireSession(): Promise<Session> {
  const session = await getCurrentSession();
  if (!session) {
    throw new UnauthorizedError();
  }
  return session;
}

export async function requireAdmin(): Promise<Session> {
  const session = await requireSession();
  if (session.role !== "admin") {
    throw new ForbiddenError();
  }
  return session;
}

export class UnauthorizedError extends Error {
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}
