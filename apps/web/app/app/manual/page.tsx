import { ManualBuilder } from "@/components/manual-builder";

export default function ManualPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Build a slip</h1>
        <p className="mt-1 text-sm text-muted">Pick games yourself when a booking code cannot be read.</p>
      </div>
      <ManualBuilder />
    </div>
  );
}
