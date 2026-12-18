import { TriangleAlert } from "lucide-react";

export default function SuspendedPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col items-center justify-center px-4 text-center">
      <TriangleAlert size={32} strokeWidth={1.75} className="text-maybe" aria-hidden />
      <h1 className="mt-4 font-display text-2xl font-bold">Account suspended</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Contact support if you think this is a mistake.
      </p>
    </main>
  );
}
