import { cookies } from "next/headers";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  ROLE_COOKIE,
} from "@/lib/auth/session";
import { handleError, ok } from "@/lib/api/response";

export async function POST() {
  try {
    const store = await cookies();
    store.delete(ACCESS_TOKEN_COOKIE);
    store.delete(REFRESH_TOKEN_COOKIE);
    store.delete(ROLE_COOKIE);
    return ok({});
  } catch (error) {
    return handleError(error);
  }
}
