import { MergeSlips } from "@/components/merge-slips";

export default function MergePage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Merge slips</h1>
        <p className="mt-1 text-sm text-muted">Combine slips into one and analyse them together.</p>
      </div>
      <MergeSlips />
    </div>
  );
}
