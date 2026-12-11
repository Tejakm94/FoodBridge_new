import Link from "next/link";
import { PageHero } from "@/components/PageHero";
import together from "../../../public/images/together.jpg";
import { requireRole } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { resolveFlag, setUserStatus } from "@/app/actions/food";
import { PinMap } from "@/components/Map";
import { DeliveryList, Stat, type DeliveryRow } from "@/components/DeliveryList";
import type { User } from "@/lib/types";

/** Private to the FoodBridge admin. Every query here runs only after requireRole("admin"). */
export default async function AdminDashboard() {
  await requireRole("admin");

  const [totals, pending, donors, receivers, flagged, recent, daily, people] = await Promise.all([
    queryOne<{
      donors: number; receivers: number; pending: number; donated: number; promised: number;
      delivered: number; received: number; in_progress: number; flagged: number; open_need: number;
    }>(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE role='donor')::int AS donors,
        (SELECT COUNT(*) FROM users WHERE role='receiver' AND status='approved')::int AS receivers,
        (SELECT COUNT(*) FROM users WHERE role='receiver' AND status='pending')::int AS pending,
        COALESCE((SELECT SUM(servings_total) FROM donations), 0)::int AS donated,
        COALESCE((SELECT SUM(servings) FROM deliveries WHERE status <> 'cancelled'), 0)::int AS promised,
        COALESCE((SELECT SUM(servings) FROM deliveries WHERE status IN ('handed_over','confirmed')), 0)::int AS delivered,
        COALESCE((SELECT SUM(received_servings) FROM deliveries WHERE status = 'confirmed'), 0)::int AS received,
        (SELECT COUNT(*) FROM deliveries WHERE status IN ('accepted','on_the_way'))::int AS in_progress,
        (SELECT COUNT(*) FROM deliveries WHERE flagged)::int AS flagged,
        COALESCE((SELECT SUM(servings_needed - servings_committed) FROM food_requests
                  WHERE status='open' AND needed_by > now()), 0)::int AS open_need`,
    ),
    query<User>(`SELECT * FROM users WHERE role='receiver' AND status='pending' ORDER BY created_at`),
    query<{ id: string; org_name: string; org_type: string; city: string; status: string; phone: string;
            lat: number; lng: number; location_source: string | null; location_accuracy: number | null;
            donations: number; posted: number; delivered: number; flagged: number }>(
      `SELECT u.id, u.org_name, u.org_type, u.city, u.status, u.phone, u.lat, u.lng, u.location_source, u.location_accuracy,
         (SELECT COUNT(*) FROM donations WHERE donor_id=u.id)::int AS donations,
         COALESCE((SELECT SUM(servings_total) FROM donations WHERE donor_id=u.id),0)::int AS posted,
         COALESCE((SELECT SUM(servings) FROM deliveries WHERE donor_id=u.id AND status IN ('handed_over','confirmed')),0)::int AS delivered,
         (SELECT COUNT(*) FROM deliveries WHERE donor_id=u.id AND flagged)::int AS flagged
       FROM users u WHERE u.role='donor' ORDER BY delivered DESC, u.created_at DESC`,
    ),
    query<{ id: string; org_name: string; org_type: string; city: string; status: string; phone: string;
            lat: number; lng: number; location_source: string | null; location_accuracy: number | null;
            people_served: number | null; requested: number; received: number; deliveries: number }>(
      `SELECT u.id, u.org_name, u.org_type, u.city, u.status, u.phone, u.people_served,
         u.lat, u.lng, u.location_source, u.location_accuracy,
         COALESCE((SELECT SUM(servings_needed) FROM food_requests WHERE receiver_id=u.id AND status<>'cancelled'),0)::int AS requested,
         COALESCE((SELECT SUM(received_servings) FROM deliveries WHERE receiver_id=u.id AND status='confirmed'),0)::int AS received,
         (SELECT COUNT(*) FROM deliveries WHERE receiver_id=u.id AND status<>'cancelled')::int AS deliveries
       FROM users u WHERE u.role='receiver' AND u.status <> 'pending' ORDER BY received DESC, u.created_at DESC`,
    ),
    query<DeliveryRow & { donor_name: string }>(
      `SELECT d.id, d.servings, d.status, d.mode, d.flagged, d.received_servings, d.updated_at,
              ru.org_name AS other_name, du.org_name AS donor_name, dn.title
       FROM deliveries d JOIN users ru ON ru.id=d.receiver_id JOIN users du ON du.id=d.donor_id
       JOIN donations dn ON dn.id=d.donation_id WHERE d.flagged ORDER BY d.updated_at DESC`,
    ),
    query<DeliveryRow & { donor_name: string }>(
      `SELECT d.id, d.servings, d.status, d.mode, d.flagged, d.received_servings, d.updated_at,
              ru.org_name AS other_name, du.org_name AS donor_name, dn.title
       FROM deliveries d JOIN users ru ON ru.id=d.receiver_id JOIN users du ON du.id=d.donor_id
       JOIN donations dn ON dn.id=d.donation_id ORDER BY d.updated_at DESC LIMIT 15`,
    ),
    query<{ day: string; delivered: number }>(
      `SELECT to_char(g.day, 'DD Mon') AS day,
              COALESCE(SUM(d.servings) FILTER (WHERE d.status IN ('handed_over','confirmed')), 0)::int AS delivered
       FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - 13, (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day') AS g(day)
       LEFT JOIN deliveries d ON (d.updated_at AT TIME ZONE 'Asia/Kolkata')::date = g.day::date
       GROUP BY g.day ORDER BY g.day`,
    ),
    query<{ lat: number; lng: number; org_name: string; role: string }>(
      `SELECT lat, lng, org_name, role FROM users WHERE role IN ('donor','receiver') AND status='approved'`,
    ),
  ]);

  const t = totals!;
  const maxDay = Math.max(1, ...daily.map((d) => d.delivered));

  return (
    <>
    <PageHero image={together} kicker="Private · Admin only" title="FoodBridge control room" subtitle="Every donor, every receiver, every plate." />
    <div className="container-page space-y-10 py-10">

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Servings donated (posted)" value={fmtNum(t.donated)} tone="text-saffron-600" />
        <Stat label="Servings sent to NGOs" value={fmtNum(t.delivered)} />
        <Stat label="Servings received (confirmed)" value={fmtNum(t.received)} />
        <Stat
          label="Gap: sent but not confirmed / short"
          value={fmtNum(Math.max(t.delivered - t.received, 0))}
          tone={t.delivered - t.received > 0 ? "text-red-600" : "text-leaf-700"}
        />
        <Stat label="Donors" value={fmtNum(t.donors)} tone="text-ink" />
        <Stat label="Approved receivers" value={fmtNum(t.receivers)} tone="text-ink" />
        <Stat label="Deliveries in progress" value={fmtNum(t.in_progress)} tone="text-blue-700" />
        <Stat label="Unmet need (open requests)" value={fmtNum(t.open_need)} tone="text-saffron-600" />
      </div>

      {/* Approvals */}
      <section>
        <h2 className="mb-3 text-xl font-semibold">
          Receivers waiting for verification {t.pending > 0 && <span className="badge bg-saffron-100 text-saffron-600">{t.pending}</span>}
        </h2>
        {pending.length ? (
          <div className="space-y-3">
            {pending.map((u) => (
              <div key={u.id} className="card flex flex-wrap items-center gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{u.org_name} <span className="font-normal text-ink/50">· {u.org_type}</span></div>
                  <div className="text-sm text-ink/60">
                    Reg. no. <b>{u.reg_number}</b> · serves {u.people_served} · {u.address}, {u.city}
                  </div>
                  <div className="text-sm text-ink/60">{u.contact_name} · {u.phone} · {u.email} · joined {fmtDateTime(u.created_at)}</div>
                  <div className="mt-1.5"><LocationBadge source={u.location_source} accuracy={u.location_accuracy} lat={u.lat} lng={u.lng} /></div>
                </div>
                <form action={setUserStatus}>
                  <input type="hidden" name="user_id" value={u.id} />
                  <input type="hidden" name="status" value="approved" />
                  <button className="btn-primary">Approve</button>
                </form>
                <form action={setUserStatus}>
                  <input type="hidden" name="user_id" value={u.id} />
                  <input type="hidden" name="status" value="blocked" />
                  <button className="btn-danger">Reject</button>
                </form>
              </div>
            ))}
          </div>
        ) : (
          <p className="card p-5 text-sm text-ink/60">No one is waiting. 🎉</p>
        )}
      </section>

      {/* Flagged */}
      <section>
        <h2 className="mb-3 text-xl font-semibold">Flagged deliveries (received less than sent)</h2>
        {flagged.length ? (
          <ul className="card divide-y divide-black/5">
            {flagged.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 p-4">
                <Link href={`/deliveries/${d.id}`} className="min-w-0 flex-1 hover:underline">
                  <div className="font-medium">{d.donor_name} → {d.other_name}</div>
                  <div className="text-sm text-red-700">Sent {d.servings}, received {d.received_servings ?? "?"} · {d.title}</div>
                </Link>
                <form action={resolveFlag}>
                  <input type="hidden" name="delivery_id" value={d.id} />
                  <button className="btn-ghost !py-1.5 text-xs">Mark reviewed</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="card p-5 text-sm text-ink/60">No flagged deliveries.</p>
        )}
      </section>

      {/* Chart + map */}
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="font-semibold">Servings delivered, last 14 days</h2>
          <div className="mt-6 flex h-48 items-end gap-1.5">
            {daily.map((d) => (
              <div key={d.day} className="group flex flex-1 flex-col items-center justify-end gap-1" title={`${d.day}: ${d.delivered}`}>
                <span className="text-[10px] text-ink/50 opacity-0 group-hover:opacity-100">{d.delivered}</span>
                <div className="w-full rounded-t-md bg-leaf-500" style={{ height: `${(d.delivered / maxDay) * 100}%`, minHeight: 2 }} />
                <span className="text-[10px] text-ink/40">{d.day.split(" ")[0]}</span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <PinMap
            height={290}
            pins={people.map((p) => ({ lat: p.lat, lng: p.lng, label: p.org_name, color: p.role === "donor" ? "saffron" : "leaf" }))}
          />
          <p className="mt-2 text-xs text-ink/50">Orange = donors · Green = receivers</p>
        </div>
      </section>

      {/* Donors */}
      <section>
        <h2 className="mb-3 text-xl font-semibold">Donors</h2>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-ink/50">
              <tr><th className="p-3">Donor</th><th className="p-3">Location</th><th className="p-3">Donations</th><th className="p-3">Servings posted</th><th className="p-3">Delivered</th><th className="p-3">Flags</th><th className="p-3">Status</th><th className="p-3"></th></tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {donors.map((u) => (
                <tr key={u.id}>
                  <td className="p-3"><div className="font-medium">{u.org_name}</div><div className="text-xs text-ink/50">{u.org_type} · {u.phone}</div></td>
                  <td className="p-3"><div>{u.city}</div><LocationBadge source={u.location_source} accuracy={u.location_accuracy} lat={u.lat} lng={u.lng} /></td>
                  <td className="p-3">{u.donations}</td>
                  <td className="p-3">{fmtNum(u.posted)}</td>
                  <td className="p-3 font-semibold text-leaf-700">{fmtNum(u.delivered)}</td>
                  <td className="p-3">{u.flagged ? <span className="badge bg-red-100 text-red-700">{u.flagged}</span> : "—"}</td>
                  <td className="p-3 capitalize">{u.status}</td>
                  <td className="p-3"><BlockToggle id={u.id} status={u.status} /></td>
                </tr>
              ))}
              {!donors.length && <tr><td colSpan={8} className="p-4 text-ink/50">No donors yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {/* Receivers */}
      <section>
        <h2 className="mb-3 text-xl font-semibold">Receivers (NGOs, ashrams, orphanages…)</h2>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-ink/50">
              <tr><th className="p-3">Receiver</th><th className="p-3">Location</th><th className="p-3">Serves</th><th className="p-3">Requested</th><th className="p-3">Received</th><th className="p-3">Deliveries</th><th className="p-3">Status</th><th className="p-3"></th></tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {receivers.map((u) => (
                <tr key={u.id}>
                  <td className="p-3"><div className="font-medium">{u.org_name}</div><div className="text-xs text-ink/50">{u.org_type} · {u.phone}</div></td>
                  <td className="p-3"><div>{u.city}</div><LocationBadge source={u.location_source} accuracy={u.location_accuracy} lat={u.lat} lng={u.lng} /></td>
                  <td className="p-3">{u.people_served ?? "—"}</td>
                  <td className="p-3">{fmtNum(u.requested)}</td>
                  <td className="p-3 font-semibold text-leaf-700">{fmtNum(u.received)}</td>
                  <td className="p-3">{u.deliveries}</td>
                  <td className="p-3 capitalize">{u.status}</td>
                  <td className="p-3"><BlockToggle id={u.id} status={u.status} /></td>
                </tr>
              ))}
              {!receivers.length && <tr><td colSpan={8} className="p-4 text-ink/50">No receivers yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Latest deliveries</h2>
        <DeliveryList
          rows={recent.map((r) => ({ ...r, other_name: `${r.donor_name} → ${r.other_name}` }))}
          otherLabel="Route"
          empty="No deliveries yet."
        />
      </section>
    </div>
    </>
  );
}

function BlockToggle({ id, status }: { id: string; status: string }) {
  const next = status === "blocked" ? "approved" : "blocked";
  return (
    <form action={setUserStatus}>
      <input type="hidden" name="user_id" value={id} />
      <input type="hidden" name="status" value={next} />
      <button className={next === "blocked" ? "text-xs text-red-700 hover:underline" : "text-xs text-leaf-700 hover:underline"}>
        {next === "blocked" ? "Block" : "Unblock"}
      </button>
    </form>
  );
}

function LocationBadge({
  source,
  accuracy,
  lat,
  lng,
}: {
  source: string | null;
  accuracy: number | null;
  lat: number;
  lng: number;
}) {
  const [text, tone] =
    source === "gps"
      ? [`Live GPS${accuracy ? ` ±${accuracy} m` : ""}`, "bg-leaf-100 text-leaf-700"]
      : source === "adjusted"
        ? ["Live GPS, pin moved", "bg-saffron-100 text-saffron-600"]
        : source === "manual"
          ? ["Pinned by hand", "bg-red-100 text-red-700"]
          : ["Not recorded", "bg-gray-100 text-gray-600"];
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className={`badge ${tone}`}>📍 {text}</span>
      <a
        className="text-xs text-leaf-700 underline"
        target="_blank"
        rel="noreferrer"
        href={`https://www.google.com/maps?q=${lat},${lng}`}
      >
        View on map
      </a>
    </span>
  );
}
