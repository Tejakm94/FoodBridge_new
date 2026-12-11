import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import children from "../../../public/images/children.jpg";
import { requireRole } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { fmtDateTime, fmtNum, fmtRelative, nowMs } from "@/lib/format";
import { cancelRequest } from "@/app/actions/food";
import { DeliveryList, Stat, type DeliveryRow } from "@/components/DeliveryList";
import type { FoodRequest } from "@/lib/types";

export default async function ReceiverDashboard() {
  const me = await requireRole("receiver");

  const [requests, deliveries, totals] = await Promise.all([
    query<FoodRequest>(
      `SELECT * FROM food_requests WHERE receiver_id = $1 ORDER BY created_at DESC LIMIT 20`,
      [me.id],
    ),
    query<DeliveryRow & { otp: string }>(
      `SELECT d.id, d.servings, d.status, d.mode, d.flagged, d.received_servings, d.updated_at, d.otp,
              u.org_name AS other_name, dn.title
       FROM deliveries d JOIN users u ON u.id = d.donor_id JOIN donations dn ON dn.id = d.donation_id
       WHERE d.receiver_id = $1 ORDER BY d.updated_at DESC LIMIT 30`,
      [me.id],
    ),
    queryOne<{ requested: number; received: number; donors: number }>(
      `SELECT COALESCE((SELECT SUM(servings_needed) FROM food_requests WHERE receiver_id = $1 AND status <> 'cancelled'), 0)::int AS requested,
              COALESCE((SELECT SUM(received_servings) FROM deliveries WHERE receiver_id = $1 AND status = 'confirmed'), 0)::int AS received,
              (SELECT COUNT(DISTINCT donor_id) FROM deliveries WHERE receiver_id = $1 AND status = 'confirmed')::int AS donors`,
      [me.id],
    ),
  ]);

  const now = nowMs();
  const incoming = deliveries.filter((d) => ["accepted", "on_the_way", "handed_over"].includes(d.status));

  return (
    <>
    <PageHero image={children} kicker={`Receiver · ${me.org_type}`} title={me.org_name} subtitle={`Serving ${me.people_served ?? "—"} people · ${me.city}`}>
      {me.status === "approved" && (
        <Link href="/receiver/new" className="btn-accent !px-6 !py-3">+ Request food</Link>
      )}
    </PageHero>
    <div className="container-page space-y-10 py-10">
      {me.status === "pending" && (
        <div className="card border-2 border-saffron-400 bg-saffron-50 p-6">
          <h2 className="font-semibold text-saffron-600">Your account is being verified</h2>
          <p className="mt-1 text-sm text-ink/70">
            FoodBridge checks every receiver (registration no. {me.reg_number}) before they can request food.
            This usually takes less than a day. You&apos;ll be able to post requests here once approved.
          </p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Servings requested" value={fmtNum(totals?.requested)} tone="text-saffron-600" />
        <Stat label="Servings received" value={fmtNum(totals?.received)} />
        <Stat label="Donors who helped" value={fmtNum(totals?.donors)} />
      </div>

      {incoming.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">Food coming to you</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {incoming.map((d) => (
              <Link key={d.id} href={`/deliveries/${d.id}`} className="card flex items-center gap-4 p-5 hover:border-leaf-500">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{d.title} · {d.servings} servings</div>
                  <div className="text-sm text-ink/60">From {d.other_name} · {d.mode === "donor_drop" ? "they drop off" : "you pick up"}</div>
                </div>
                {d.status !== "handed_over" ? (
                  <div className="text-center">
                    <div className="text-xs text-ink/50">Handover code</div>
                    <div className="font-mono text-2xl font-bold tracking-widest text-leaf-700">{d.otp}</div>
                  </div>
                ) : (
                  <span className="badge bg-saffron-100 text-saffron-600">Confirm quantity →</span>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xl font-semibold">My requests</h2>
        {requests.length ? (
          <div className="space-y-3">
            {requests.map((r) => {
              const expired = r.status === "open" && new Date(r.needed_by).getTime() <= now;
              const pct = Math.min(100, (r.servings_committed / r.servings_needed) * 100);
              return (
                <div key={r.id} className="card p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold">
                        {r.servings_needed} servings · {r.food_pref === "any" ? "Veg or non-veg" : r.food_pref === "veg" ? "Veg only" : "Non-veg"}
                      </div>
                      <div className="text-sm text-ink/60">
                        Needed by {fmtDateTime(r.needed_by)} ({fmtRelative(r.needed_by)}){r.notes ? ` · ${r.notes}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`badge ${expired ? "bg-gray-100 text-gray-600" : r.status === "open" ? "bg-saffron-100 text-saffron-600" : r.status === "fulfilled" ? "bg-leaf-100 text-leaf-700" : "bg-gray-100 text-gray-600"}`}>
                        {expired ? "Expired" : r.status === "open" ? "Open" : r.status === "fulfilled" ? "Fully covered" : "Cancelled"}
                      </span>
                      {r.status === "open" && !expired && (
                        <form action={cancelRequest}>
                          <input type="hidden" name="request_id" value={r.id} />
                          <button className="text-xs text-red-700 hover:underline">Close request</button>
                        </form>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-black/5">
                    <div className="h-2 rounded-full bg-leaf-500" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1 text-xs text-ink/50">{r.servings_committed} of {r.servings_needed} servings promised by donors</div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="card p-6 text-sm text-ink/60">No requests yet.</p>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">All deliveries</h2>
        <DeliveryList rows={deliveries} otherLabel="From" empty="No deliveries yet." />
      </section>
    </div>
    </>
  );
}
