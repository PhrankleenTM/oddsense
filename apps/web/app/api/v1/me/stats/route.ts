import { fail, ok } from "@/lib/api";
import { requireSession } from "@/lib/session";
import { userStats } from "@/lib/stats";

export async function GET() {
  const session = await requireSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in first.", 401);
  return ok(await userStats(session.user.id));
}
