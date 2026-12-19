export const dynamic = "force-dynamic";

import { analyses, shares } from "@oddsense/db";
import { and, eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

function slug(): string {
  const bytes = randomBytes(8);
  return [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in first.", 401);

  const db = getDb();
  const [analysis] = await db
    .select()
    .from(analyses)
    .where(and(eq(analyses.id, id), eq(analyses.user_id, session.user.id)))
    .limit(1);
  if (!analysis) return fail("NOT_FOUND", "Analysis not found.", 404);

  const code = slug();
  await db.insert(shares).values({ slug: code, user_id: session.user.id, analysis_id: analysis.id });

  return ok({
    slug: code,
    url: `${env.NEXT_PUBLIC_APP_URL}/s/${code}`,
  });
}
