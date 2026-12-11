import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { findMatches } from "@/lib/matching";
import { fmtDateTime, fmtRelative, nowMs } from "@/lib/format";
import { cancelDonation } from "@/app/actions/food";
import { PinMap } from "@/components/Map";
import { DeliveryList, type DeliveryRow } from "@/components/DeliveryList";
import type { Donation } from "@/lib/types";
import { SendForm } from "./SendForm";

export default async function DonationPage({ params }: PageProps<"/donor/donations/[id]">) {
  const donor = await requireRole("donor");
  const { id } = await params;
  const donation = await queryOne<Donation>(`SELECT * FROM donations WHERE id = $1 AND donor_id = $2`, [id, donor.id]);
  if (!donation) notFound();

  const expired = new Date(donation.best_before).getTime() <= nowMs();
  const open = donation.status === "available" && donation.servings_left > 0 && !expired;
  const [matches, sent] = await Promise.all([
    open ? findMatches(donation) : Promise.resolve([]),
    query<DeliveryRow>(
      `SELECT d.id, d.servings, d.status, d.mode, d.flagged, d.received_servings, d.updated_at,
              u.org_name AS other_name, $2::text AS title
       FROM deliveries d JOIN users u ON u.id = d.receiver_id
       WHERE d.donation_id = $1 ORDER BY d.created_at DESC`,
      [donation.id, donation.title],
    ),
  ]);

  return (
    <div className="container-page space-y-8 py-10">
      <Link href="/donor" className="text-sm text-leaf-700 hover:underline">← My donations</Link>

      <div className="card grid gap-6 overflow-hidden md:grid-cols-[280px_1fr]">
        {donation.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={donation.photo} alt={donation.title} className="h-full max-h-72 w-full object-cover" />
        ) : (
          <div className="bg-saffron-50" />
        )}
        <div className="p-6 md:pl-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`badge ${donation.food_type === "veg" ? "bg-leaf-100 text-leaf-700" : "bg-red-100 text-red-700"}`}>
              {donation.food_type === "veg" ? "Veg" : "Non-veg"}
            </span>
            {expired && <span className="badge bg-gray-100 text-gray-600">Past best-before</span>}
            {donation.status === "cancelled" && <span className="badge bg-gray-100 text-gray-600">Withdrawn</span>}
          </div>
          <h1 className="h-display mt-2 text-3xl font-semibold text-leaf-900">{donation.title}</h1>
          {donation.description && <p className="mt-1 text-ink/70">{donation.description}</p>}
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-ink/50">Total</dt><dd className="text-lg font-semibold">{donation.servings_total}</dd></div>
            <div><dt className="text-ink/50">Left to send</dt><dd className="text-lg font-semibold text-saffron-600">{donation.servings_left}</dd></div>
            <div><dt className="text-ink/50">Cooked</dt><dd>{fmtDateTime(donation.cooked_at)}</dd></div>
            <div><dt className="text-ink/50">Best before</dt><dd>{fmtDateTime(donation.best_before)} <span className="text-ink/50">({fmtRelative(donation.best_before)})</span></dd></div>
          </dl>
          {open && (
            <form action={cancelDonation} className="mt-5">
              <input type="hidden" name="donation_id" value={donation.id} />
              <button className="btn-danger !py-1.5 text-xs">Withdraw remaining servings</button>
            </form>
          )}
        </div>
      </div>

      {open && (
        <section>
          <div className="mb-4">
            <h2 className="text-2xl font-semibold">Who should get this food?</h2>
            <p className="text-sm text-ink/60">
              Receivers are ranked by need, fairness (those who already got food today go lower), distance and
              urgency. You can split your {donation.servings_left} servings across several receivers.
            </p>
          </div>
          {matches.length ? (
            <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
              <ol className="space-y-4">
                {matches.map((m, i) => (
                  <li key={m.request_id} className={`card p-5 ${i === 0 ? "border-2 border-leaf-500" : ""}`}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="grid h-7 w-7 place-items-center rounded-full bg-leaf-100 text-sm font-bold text-leaf-700">{i + 1}</span>
                          <span className="font-semibold">{m.org_name}</span>
                          {i === 0 && <span className="badge bg-leaf-600 text-white">Best match</span>}
                        </div>
                        <div className="mt-1 text-sm text-ink/60">
                          {m.org_type} · {m.city} · {m.distanceKm.toFixed(1)} km away
                          {m.people_served ? ` · serves ${m.people_served} people` : ""}
                        </div>
                      </div>
                      <div className="text-right text-sm">
                        <div className="font-semibold">Needs {m.remaining} more</div>
                        <div className="text-ink/50">of {m.servings_needed} · by {fmtDateTime(m.needed_by)}</div>
                      </div>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-black/5">
                      <div className="h-2 rounded-full bg-leaf-500" style={{ width: `${(m.servings_committed / m.servings_needed) * 100}%` }} />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {m.reasons.map((r) => <span key={r} className="badge bg-black/5 text-ink/70">{r}</span>)}
                    </div>
                    {m.notes && <p className="mt-2 text-sm text-ink/60">“{m.notes}”</p>}
                    <SendForm donationId={donation.id} requestId={m.request_id} max={m.canGive} />
                  </li>
                ))}
              </ol>
              <div className="lg:sticky lg:top-20 lg:self-start">
                <PinMap
                  height={420}
                  pins={[
                    { lat: donation.lat, lng: donation.lng, label: "Your pickup point", color: "saffron" },
                    ...matches.map((m, i) => ({ lat: m.lat, lng: m.lng, label: `${i + 1}. ${m.org_name}`, color: "leaf" as const })),
                  ]}
                />
                <p className="mt-2 text-xs text-ink/50">Orange = you · Green = receivers</p>
              </div>
            </div>
          ) : (
            <p className="card p-6 text-sm text-ink/60">
              No open requests match this food right now (type, timing or everyone is covered). We&apos;ll keep it
              listed. Check back soon.
            </p>
          )}
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xl font-semibold">Sent from this donation</h2>
        <DeliveryList rows={sent} otherLabel="To" empty="Nothing sent yet." />
      </section>
    </div>
  );
}
