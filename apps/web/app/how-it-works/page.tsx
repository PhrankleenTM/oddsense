import { ShieldCheck } from "lucide-react";
import { LogoMark } from "@/components/logo-mark";

export const metadata = {
  title: "How it works - Oddsense",
  description: "The maths behind Oddsense, in plain language.",
};

const sections = [
  {
    title: "Where the numbers come from",
    body: "Your slip comes from the bookmaker's own booking code page. Games are matched to public fixture data (ESPN for now). Team ratings come from finished results, fitted with a Dixon-Coles model that weights recent matches more.",
  },
  {
    title: "How a leg gets a probability",
    body: "The ratings give expected goals for each side. From that we build a full scoreline matrix and read off the exact market you picked, home win, over 2.5, both teams to score and so on. When market odds exist we de-vig them and blend, because the market is usually the better single predictor.",
  },
  {
    title: "Why the whole slip chance is small",
    body: "Each extra leg multiplies the chance of failure. Twenty-one legs at 80% each is about 1% for the whole slip. Trimming raises that chance but lowers the payout. We always show both, side by side.",
  },
  {
    title: "What can go wrong",
    body: "A game can be matched to the wrong fixture, a team can have thin data, or a market may not be supported. Each leg carries a grade (A, B, C) saying how much data backed it, and unsupported legs are left out instead of guessed.",
  },
  {
    title: "AI is not allowed to invent the number",
    body: "Language models are bad at arithmetic. The model explains and may nudge a probability by at most 5 percentage points when it cites a specific fact. Adjustments without a source are dropped to zero.",
  },
];

export default function HowItWorksPage() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <a href="/" className="flex items-center gap-2" aria-label="Oddsense home">
          <LogoMark size={28} />
          <span className="font-display text-lg font-bold lowercase tracking-tight">oddsense</span>
        </a>
        <a href="/track-record" className="text-sm font-semibold text-muted">Track record</a>
      </header>

      <h1 className="mt-6 font-display text-3xl font-bold tracking-tight">How it works</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Plain language, no hand waving. If something here sounds too good, it is not in the product.
      </p>

      <div className="mt-6 space-y-4">
        {sections.map((s) => (
          <section key={s.title} className="rounded-lg border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
          </section>
        ))}
      </div>

      <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted">
        <ShieldCheck size={14} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0" />
        18+ only. Statistical estimates, not guarantees. Oddsense does not accept bets.
      </p>
    </main>
  );
}
