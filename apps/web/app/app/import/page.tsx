import { SlipImport } from "@/components/slip-import";

export default function ImportPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Import a slip</h1>
        <p className="mt-1 text-sm text-muted">Paste a booking code from one of the supported bookmakers.</p>
      </div>
      <SlipImport context="app" />
    </div>
  );
}
