import { LogoMark } from "@/components/logo-mark";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-4 py-6 sm:py-10">
      <a href="/" className="flex items-center gap-2 self-start" aria-label="Oddsense home">
        <LogoMark size={28} />
        <span className="font-display text-lg font-bold lowercase tracking-tight">oddsense</span>
      </a>
      <div className="flex flex-1 items-center py-8">{children}</div>
      <p className="text-xs text-muted">18+ only. Oddsense does not accept bets.</p>
    </main>
  );
}
