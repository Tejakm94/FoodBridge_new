import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import kitchen from "../../../public/images/kitchen.jpg";
import { requireRole } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { fmtDateTime, fmtNum, fmtRelative, nowMs } from "@/lib/format";
import { DeliveryList, Stat, type DeliveryRow } from "@/components/DeliveryList";
import type { Donation } from "@/lib/types";

export default async function DonorDashboard() {
  const donor = await requireRole("donor");

  const [donations, deliveries, totals] = await Promise.all([
    query<Omit<Donation, "photo"> & { has_photo: boolean }>(
      `SELECT id, title, food_type, servings_total, servings_left, best_before, status, created_at
       FROM donations WHERE donor_id = $1 ORDER BY created_at DESC LIMIT 30`,
      [donor.id],
    ),
    query<DeliveryRow>(
      `SELECT d.id, d.servings, d.status, d.mode, d.flagged, d.received_servings, d.updated_at,
              u.org_name AS other_name, dn.title
       FROM deliveries d JOIN users u ON u.id = d.receiver_id JOIN donations dn ON dn.id = d.donation_id
       WHERE d.donor_id = $1 ORDER BY d.updated_at DESC LIMIT 30`,
      [donor.id],
    ),
    queryOne<{ posted: number; delivered: number; receivers: number }>(
      `SELECT COALESCE((SELECT SUM(servings_total) FROM donations WHERE donor_id = $1), 0)::int AS posted,
              COALESCE((SELECT SUM(COALESCE(received_servings, servings)) FROM deliveries
                        WHERE donor_id = $1 AND status IN ('handed_over','confirmed')), 0)::int AS delivered,
              (SELECT COUNT(DISTINCT receiver_id) FROM deliveries
                WHERE donor_id = $1 AND status IN ('handed_over','confirmed'))::int AS receivers`,
      [donor.id],
    ),
  ]);

  const now = nowMs();
  const active = donations.filter(
    (d) => d.status === "available" && d.servings_left > 0 && new Date(d.best_before).getTime() > now,
  );

  return (
    <>
    <PageHero
      image={kitchen}
      tone="saffron"
      kicker={`Donor · ${donor.org_type}`}
      title={`Namaskara, ${donor.contact_name.split(" ")[0]}`}
      subtitle={donor.org_name}
    >
      <Link href="/donor/new" className="btn bg-white !px-6 !py-3 text-saffron-700 hover:bg-saffron-50">+ Donate surplus food</Link>
    </PageHero>
    <div className="container-page space-y-10 py-10">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Servings you posted" value={fmtNum(totals?.posted)} tone="text-saffron-600" />
        <Stat label="Servings delivered" value={fmtNum(totals?.delivered)} />
        <Stat label="Receivers helped" value={fmtNum(totals?.receivers)} />
      </div>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Food still to send</h2>
        {active.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {active.map((d) => (
              <Link key={d.id} href={`/donor/donations/${d.id}`} className="card flex items-center gap-4 p-5 hover:border-saffron-400">
                <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-saffron-100 text-lg font-bold text-saffron-600">
                  {d.servings_left}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{d.title}</div>
                  <div className="text-sm text-ink/60">
                    {d.servings_left} of {d.servings_total} servings left · fresh till {fmtDateTime(d.best_before)} ({fmtRelative(d.best_before)})
                  </div>
                </div>
                <span className="text-sm font-semibold text-leaf-700">Find receivers →</span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="card p-6 text-sm text-ink/60">
            Nothing waiting to be sent. Have surplus food? <Link href="/donor/new" className="font-semibold text-leaf-700 underline">Post it now</Link>.
          </p>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Deliveries</h2>
        <DeliveryList rows={deliveries} otherLabel="To" empty="No deliveries yet. Post food and choose a receiver to start one." />
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">All my donations</h2>
        {donations.length ? (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-ink/50">
                <tr><th className="p-3">Food</th><th className="p-3">Type</th><th className="p-3">Servings</th><th className="p-3">Left</th><th className="p-3">Posted</th><th className="p-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {donations.map((d) => {
                  const expired = new Date(d.best_before).getTime() <= now;
                  return (
                    <tr key={d.id}>
                      <td className="p-3"><Link className="font-medium text-leaf-700 hover:underline" href={`/donor/donations/${d.id}`}>{d.title}</Link></td>
                      <td className="p-3">{d.food_type === "veg" ? "Veg" : "Non-veg"}</td>
                      <td className="p-3">{d.servings_total}</td>
                      <td className="p-3">{d.servings_left}</td>
                      <td className="p-3">{fmtDateTime(d.created_at)}</td>
                      <td className="p-3 capitalize">{d.status === "available" && expired ? "Expired" : d.status === "allocated" ? "All sent" : d.status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="card p-6 text-sm text-ink/60">You haven&apos;t posted any food yet.</p>
        )}
      </section>
    </div>
    </>
  );
}
