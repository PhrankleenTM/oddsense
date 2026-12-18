import { analyses, legAnalyses, shares, slipLegs, slips } from "@oddsense/db";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LogoMark } from "@/components/logo-mark";
import { GradeBadge, VerdictChip } from "@/components/verdict";
import { getDb } from "@/lib/db";

type Props = { params: Promise<{ slug: string }> };

function chance(p: number | null): string {
  if (p === null) return "-";
  const pct = p * 100;
  return pct >= 0.01 ? `${pct.toFixed(1)}%` : `${pct.toPrecision(2)}%`;
}

async function load(slug: string) {
  const db = getDb();
  const [share] = await db.select().from(shares).where(eq(shares.slug, slug)).limit(1);
  if (!share || share.revoked_at || !share.analysis_id) return null;
  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, share.analysis_id)).limit(1);
  if (!analysis) return null;
  const [slip] = await db.select().from(slips).where(eq(slips.id, analysis.slip_id)).limit(1);
  const rows = await db
    .select({ la: legAnalyses, leg: slipLegs })
    .from(legAnalyses)
    .innerJoin(slipLegs, eq(slipLegs.id, legAnalyses.slip_leg_id))
    .where(eq(legAnalyses.analysis_id, analysis.id));
  return { share, analysis, slip, rows };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) return { title: "Slip not found - Oddsense" };
  const odds = data.analysis.total_odds ? Number(data.analysis.total_odds).toFixed(2) : "-";
  return {
    title: `A ${odds} odds slip, honestly scored - Oddsense`,
    description: "See the real chance of every game and the trimmed version. Oddsense, cut the nonsense.",
    openGraph: {
      title: `A ${odds} odds slip, honestly scored`,
      description: "See the real chance of every game and the trimmed version.",
      images: [`/api/v1/public/s/${slug}/og`],
    },
    twitter: {
      card: "summary_large_image",
      images: [`/api/v1/public/s/${slug}/og`],
    },
  };
}

export default async function SharedSlipPage({ params }: Props) {
  const { slug } = await params;
  const data = await load(slug);
  if (!data) notFound();

  const { analysis, slip, rows } = data;
  const totalOdds = analysis.total_odds ? Number(analysis.total_odds) : null;
  const joint = analysis.joint_probability ? Number(analysis.joint_probability) : null;

  return (
    <main className="mx-auto w-full max-w-[720px] px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <a href="/" className="flex items-center gap-2" aria-label="Oddsense home">
          <LogoMark size={28} />
          <span className="font-display text-lg font-bold lowercase tracking-tight">oddsense</span>
        </a>
        <a href="/signup" className="rounded-sm bg-primary px-3 py-2 text-sm font-semibold text-primary-fg">
          Try your own
        </a>
      </header>

      <section className="mt-6 rounded-lg border border-line bg-surface p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">
          {slip?.bookmaker ?? "Shared slip"}{slip?.title ? ` - ${slip.title}` : ""}
        </p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs text-muted">Total odds</p>
            <p className="font-mono text-3xl font-bold tabular">{totalOdds?.toFixed(2) ?? "-"}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted">Chance all legs land</p>
            <p className="font-mono text-4xl font-bold tabular text-maybe">{chance(joint)}</p>
          </div>
        </div>
      </section>

      <section className="mt-4 rounded-lg border border-line bg-surface">
        <h2 className="border-b border-line px-4 py-3 font-display text-lg font-semibold">Legs</h2>
        <ul className="divide-y divide-line">
          {rows.map(({ la, leg }) => (
            <li key={leg.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {leg.home_raw} <span className="font-normal text-muted">vs</span> {leg.away_raw}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted">{leg.pick_label_raw}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <GradeBadge grade={la.grade} />
                  <span className="font-mono text-sm font-bold tabular">{Number(leg.odds).toFixed(2)}</span>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <span className="font-mono text-xs font-bold tabular text-muted">
                  {la.p_final ? `${(Number(la.p_final) * 100).toFixed(0)}%` : "-"}
                </span>
                <VerdictChip verdict={la.verdict} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-5 text-xs leading-relaxed text-muted">
        18+ only. Oddsense gives statistical estimates, not guarantees, and does not accept bets.
        Bet responsibly.
      </p>
    </main>
  );
}
