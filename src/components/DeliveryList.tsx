import Link from "next/link";
import { fmtDateTime } from "@/lib/format";
import { STATUS_LABEL, type DeliveryStatus } from "@/lib/types";

export type DeliveryRow = {
  id: string;
  servings: number;
  status: DeliveryStatus;
  mode: string;
  flagged: boolean;
  received_servings: number | null;
  updated_at: string;
  other_name: string;
  title: string;
};

const TONE: Record<DeliveryStatus, string> = {
  accepted: "bg-saffron-100 text-saffron-600",
  on_the_way: "bg-blue-100 text-blue-700",
  handed_over: "bg-leaf-100 text-leaf-700",
  confirmed: "bg-leaf-600 text-white",
  cancelled: "bg-gray-100 text-gray-500",
};

export function StatusBadge({ status }: { status: DeliveryStatus }) {
  return <span className={`badge ${TONE[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function DeliveryList({ rows, empty, otherLabel }: { rows: DeliveryRow[]; empty: string; otherLabel: string }) {
  if (!rows.length) return <p className="card p-6 text-sm text-ink/60">{empty}</p>;
  return (
    <ul className="card divide-y divide-black/5">
      {rows.map((d) => (
        <li key={d.id}>
          <Link href={`/deliveries/${d.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-black/[.02]">
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{d.title}</div>
              <div className="text-sm text-ink/60">
                {otherLabel}: {d.other_name} · {d.servings} servings ·{" "}
                {d.mode === "donor_drop" ? "Donor drops off" : "Receiver picks up"}
              </div>
            </div>
            {d.flagged && <span className="badge bg-red-100 text-red-700">Flagged</span>}
            <StatusBadge status={d.status} />
            <span className="w-32 text-right text-xs text-ink/50">{fmtDateTime(d.updated_at)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Stat({ label, value, tone = "text-leaf-700" }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="card p-5">
      <div className="text-sm text-ink/60">{label}</div>
      <div className={`h-display mt-1 text-3xl font-semibold ${tone}`}>{value}</div>
    </div>
  );
}
