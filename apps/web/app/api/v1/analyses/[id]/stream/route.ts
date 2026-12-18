import { analyses, analysisEvents } from "@oddsense/db";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { getGuestSession } from "@/lib/guest";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const session = await getSession();
  const guest = session ? null : await getGuestSession();

  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, id)).limit(1);
  const owned = analysis && (session ? analysis.user_id === session.user.id : analysis.guest_session_id === guest?.id);
  if (!analysis || !owned) {
    return new Response(JSON.stringify({ error: { code: "NOT_FOUND" } }), { status: 404 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      let lastId = 0;
      const deadline = Date.now() + 60_000;

      try {
        while (Date.now() < deadline) {
          const [current] = await db.select().from(analyses).where(eq(analyses.id, id)).limit(1);
          if (!current) {
            send("error", { code: "NOT_FOUND" });
            break;
          }

          const events = await db
            .select()
            .from(analysisEvents)
            .where(and(eq(analysisEvents.analysis_id, id), gt(analysisEvents.id, lastId)))
            .orderBy(analysisEvents.id);

          for (const event of events) {
            lastId = event.id;
            send("progress", { step: event.step, message: event.message, pct: event.pct });
          }

          if (current.status === "complete") {
            send("complete", { progress: 100 });
            break;
          }
          if (current.status === "failed" || current.status === "cancelled") {
            send("error", { code: current.error_code ?? "ANALYSIS_FAILED", message: current.error_message });
            break;
          }

          controller.enqueue(encoder.encode(": heartbeat\n\n"));
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
