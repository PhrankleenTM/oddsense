import { ConvertBox } from "@/components/convert-box";
import { LogoMark } from "@/components/logo-mark";

export const metadata = {
  title: "Convert a booking code - Oddsense",
  description: "Move your slip between bookmakers.",
};

export default function ConvertPage() {
  return (
    <main className="mx-auto w-full max-w-[640px] px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <a href="/" className="flex items-center gap-2" aria-label="Oddsense home">
          <LogoMark size={28} />
          <span className="font-display text-lg font-bold lowercase tracking-tight">oddsense</span>
        </a>
        <a href="/app" className="text-sm font-semibold text-muted">Open app</a>
      </header>

      <h1 className="mt-6 font-display text-3xl font-bold tracking-tight">Convert a booking code</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Paste a code, choose where you want to play, and we will carry the games across. Free, and no account needed.
      </p>

      <div className="mt-6">
        <ConvertBox />
      </div>

      <p className="mt-5 text-xs leading-relaxed text-muted">
        18+ only. Codes are bookmaker specific. Estimates, not guarantees. Oddsense does not accept bets.
      </p>
    </main>
  );
}
