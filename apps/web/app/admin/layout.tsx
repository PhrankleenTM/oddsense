import { notFound } from "next/navigation";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { LogoMark } from "@/components/logo-mark";

const nav = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/aliases", label: "Aliases" },
  { href: "/admin/bookmakers", label: "Bookmakers" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/jobs", label: "Jobs" },
  { href: "/admin/operations", label: "Operations" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  if (!admin) notFound();

  return (
    <main className="mx-auto w-full max-w-[1120px] px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2">
          <LogoMark size={26} />
          <span className="font-display text-lg font-bold tracking-tight">Admin</span>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted">{admin.profile.email}</span>
          <Link href="/app" className="font-semibold text-link">Back to app</Link>
        </div>
      </header>
      <nav className="flex gap-1 overflow-x-auto py-3" aria-label="Admin sections">
        {nav.map((item) => (
          <Link key={item.href} href={item.href} className="rounded-sm px-3 py-2 text-sm font-semibold text-muted hover:bg-surface hover:text-text">
            {item.label}
          </Link>
        ))}
      </nav>
      {children}
    </main>
  );
}
