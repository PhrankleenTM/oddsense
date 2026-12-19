import { LogoMark } from "@/components/logo-mark";
import Link from "next/link";

const links = [
  { href: "/legal/terms", label: "Terms" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/responsible-use", label: "Responsible use" },
];

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-[720px] px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2" aria-label="Oddsense home">
          <LogoMark size={26} />
          <span className="font-display text-lg font-bold lowercase tracking-tight">oddsense</span>
        </Link>
        <nav className="flex gap-3 text-xs font-semibold text-muted" aria-label="Legal pages">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-text">
              {l.label}
            </Link>
          ))}
        </nav>
      </header>

      <article className="prose-oddsense mt-8 space-y-4 text-sm leading-relaxed text-muted [&_h1]:font-display [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:text-text [&_h2]:mt-6 [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-text [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-text">
        {children}
      </article>

      <p className="mt-10 border-t border-line pt-4 text-xs text-muted">
        18+ only. Oddsense gives statistical estimates, not guarantees, and does not accept bets.
      </p>
    </main>
  );
}
