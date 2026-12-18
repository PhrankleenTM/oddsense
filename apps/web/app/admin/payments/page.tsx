import { payments } from "@oddsense/db";
import { desc } from "drizzle-orm";
import { getDb } from "@/lib/db";

const statusStyle: Record<string, string> = {
  success: "text-keep",
  pending: "text-maybe",
  failed: "text-cut",
  abandoned: "text-muted",
  refunded: "text-muted",
};

export default async function AdminPaymentsPage() {
  const rows = await getDb().select().from(payments).orderBy(desc(payments.created_at)).limit(50);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Paystack payments and reconciliation. Checkout lands in M8, so this is empty until then.
      </p>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-[0.04em] text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Reference</th>
              <th className="px-4 py-3 font-semibold">Plan</th>
              <th className="px-4 py-3 font-semibold">Amount</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono text-xs">{p.reference}</td>
                <td className="px-4 py-3">{p.plan_code}</td>
                <td className="px-4 py-3 font-mono tabular">NGN {(p.amount_kobo / 100).toLocaleString()}</td>
                <td className={`px-4 py-3 capitalize ${statusStyle[p.status] ?? ""}`}>{p.status}</td>
                <td className="px-4 py-3 text-xs text-muted">{p.created_at.toLocaleString()}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">No payments yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
