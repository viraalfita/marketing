import { PROJECT_NAME, createPublicClient } from "@/lib/db";
import { handleError, ok } from "@/lib/api/response";

export async function GET() {
  try {
    const pub = createPublicClient();
    const { data, error } = await pub
      .from("project_members")
      .select("user_id")
      .eq("project", PROJECT_NAME)
      .eq("role", "admin")
      .limit(1);
    if (error) throw error;
    return ok({ hasAnyAdmin: (data?.length ?? 0) > 0 });
  } catch (error) {
    return handleError(error);
  }
}
