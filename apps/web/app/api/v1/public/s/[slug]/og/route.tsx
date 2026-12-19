export const dynamic = "force-dynamic";

import { analyses, shares, slips } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

let fontCache: Buffer | null = null;

async function font(): Promise<Buffer> {
  if (!fontCache) {
    fontCache = await readFile(path.join(process.cwd(), "assets", "ArchivoBlack.ttf"));
  }
  return fontCache;
}

function chance(p: number | null): string {
  if (p === null) return "-";
  const pct = p * 100;
  return pct >= 0.01 ? `${pct.toFixed(1)}%` : `${pct.toPrecision(2)}%`;
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = getDb();
  const [share] = await db.select().from(shares).where(eq(shares.slug, slug)).limit(1);
  if (!share?.analysis_id || share.revoked_at) {
    return new Response("Not found", { status: 404 });
  }
  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, share.analysis_id)).limit(1);
  if (!analysis) return new Response("Not found", { status: 404 });
  const [slip] = await db.select().from(slips).where(eq(slips.id, analysis.slip_id)).limit(1);

  const odds = analysis.total_odds ? Number(analysis.total_odds).toFixed(2) : "-";
  const joint = analysis.joint_probability ? Number(analysis.joint_probability) : null;
  const legCount = slip?.leg_count ?? 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#070B14",
          color: "#E8ECF6",
          padding: 64,
          fontFamily: "Archivo Black",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div style={{ display: "flex", width: 58, height: 40, borderRadius: 10, background: "#3F5FFF" }} />
            <div style={{ display: "flex", fontSize: 46, fontWeight: 700, letterSpacing: -1 }}>oddsense</div>
          </div>
          <div style={{ display: "flex", fontSize: 28, color: "#8B97B5" }}>Cut the nonsense.</div>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", gap: 80 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 24, color: "#8B97B5" }}>Chance all legs land</div>
            <div style={{ display: "flex", fontSize: 132, fontWeight: 800, color: "#FFB547", lineHeight: 1 }}>
              {chance(joint)}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingBottom: 10 }}>
            <div style={{ display: "flex", fontSize: 34 }}>
              Total odds <span style={{ display: "flex", marginLeft: 10, color: "#D2FF4A" }}>{odds}</span>
            </div>
            <div style={{ display: "flex", fontSize: 34, color: "#8B97B5" }}>{legCount} legs</div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 21, color: "#8B97B5" }}>
          <div style={{ display: "flex" }}>18+ only. Estimates, not guarantees. Oddsense does not accept bets.</div>
          <div style={{ display: "flex" }}>oddsense.app</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [{ name: "Archivo Black", data: await font(), weight: 400, style: "normal" }],
    },
  );
}
