import { Activity, Percent, Scissors, ShieldCheck, Swords, Ticket } from "lucide-react";
import Link from "next/link";
import { ImportBox } from "@/components/import-box";
import { LogoMark } from "@/components/logo-mark";
import { ThemeToggle } from "@/components/theme-toggle";
import { getSession } from "@/lib/session";

const steps = [
  {
    icon: Ticket,
    title: "Paste your code",
    body: "Your slip comes in from Sportybet, Bet9ja or BetKing. Every leg, match and odds.",
  },
  {
    icon: Percent,
    title: "See the real chance",
    body: "Each game is matched to a fixture and scored by a statistical model. No made up numbers.",
  },
  {
    icon: Scissors,
    title: "Cut to your target",
    body: "Pick the odds you want. Keep the games most likely to win and drop the rest.",
  },
];

export default async function HomePage() {
  const session = await getSession();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[1120px] flex-col px-4 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-2 py-5">
        <a href="/" className="flex items-center gap-2" aria-label="Oddsense home">
          <LogoMark size={30} />
          <span className="font-display text-xl font-bold lowercase tracking-tight">oddsense</span>
        </a>
        <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-3">
          <a href="/track-record" className="hidden text-sm font-semibold text-muted hover:text-text sm:block">
            Track record
          </a>
          {!session && (
            <Link href="/login" className="rounded-sm px-3 py-2 text-sm font-semibold text-muted transition-colors hover:text-text">
              Sign in
            </Link>
          )}
          <Link href="/convert" className="rounded-sm px-2 py-2 text-sm font-semibold text-muted transition-colors hover:text-text sm:px-3">
            Convert
          </Link>
          <Link
            href={session ? "/app" : "/signup"}
            className="rounded-sm bg-primary px-3 py-2 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
          >
            {session ? "Open app" : "Get started"}
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <section className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16 lg:py-16">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-[0.04em] text-muted">
            <ShieldCheck size={14} strokeWidth={1.75} aria-hidden />
            Honest probabilities
          </p>
          <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            That 2,000 odds slip?
            <span className="block text-muted">Mostly nonsense.</span>
            <span className="block">Keep the sense.</span>
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-muted sm:text-lg">
            Paste your booking code. See the real chance of every game. Trim to the odds you want.
          </p>

          <div className="mt-8 grid gap-3 text-sm text-muted sm:grid-cols-3">
            <div className="flex items-center gap-2">
              <Activity size={16} strokeWidth={1.75} aria-hidden className="text-keep" />
              Form and ratings
            </div>
            <div className="flex items-center gap-2">
              <Swords size={16} strokeWidth={1.75} aria-hidden className="text-info" />
              Head to head
            </div>
            <div className="flex items-center gap-2">
              <Percent size={16} strokeWidth={1.75} aria-hidden className="text-maybe" />
              Market view
            </div>
          </div>
        </div>

        <div className="w-full">
          <ImportBox />
          <p className="mt-3 text-center text-xs text-muted">
            Guest try is free. No bookmaker login needed, ever.
          </p>
        </div>
      </section>

      <section className="border-t border-line py-10">
        <h2 className="font-display text-2xl font-bold tracking-tight">How it works</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {steps.map((step) => (
            <div key={step.title} className="rounded-lg border border-line bg-surface p-5">
              <step.icon size={22} strokeWidth={1.75} aria-hidden className="text-primary" />
              <h3 className="mt-3 font-display text-lg font-semibold">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-line py-10">
        <div className="rounded-lg border border-line bg-surface p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold tracking-tight">Why we show the real odds of winning</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            Trimming a slip raises the chance it lands, but it lowers the payout, and a long
            accumulator is still a long shot. We show the chance next to the odds, every time,
            even when the number is small.
          </p>
        </div>
      </section>

      <footer className="mt-auto border-t border-line py-6 text-xs leading-relaxed text-muted">
        <nav className="mb-3 flex flex-wrap gap-4 font-semibold" aria-label="Footer">
          <a href="/how-it-works" className="hover:text-text">How it works</a>
          <a href="/track-record" className="hover:text-text">Track record</a>
          <a href="/legal/terms" className="hover:text-text">Terms</a>
          <a href="/legal/privacy" className="hover:text-text">Privacy</a>
          <a href="/legal/responsible-use" className="hover:text-text">Responsible use</a>
        </nav>
        <p className="flex items-start gap-2">
          <ShieldCheck size={14} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0" />
          <span>
            18+ only. Oddsense gives statistical estimates, not guarantees, and does not accept
            bets. Bet responsibly.
          </span>
        </p>
      </footer>
    </main>
  );
}
