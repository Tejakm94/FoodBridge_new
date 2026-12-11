import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser, homeFor } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { distanceKm } from "@/lib/matching";
import { fmtDateTime } from "@/lib/format";
import { cancelDelivery, markOnTheWay } from "@/app/actions/food";
import { PinMap } from "@/components/Map";
import { StatusBadge } from "@/components/DeliveryList";
import type { Delivery } from "@/lib/types";
import { AutoRefresh, ConfirmForm, HandoverForm } from "./DeliveryActions";

type Full = Delivery & {
  title: string; food_type: string; photo: string | null; best_before: string;
  pickup_address: string; p_lat: number; p_lng: number;
  donor_name: string; donor_phone: string;
  receiver_name: string; receiver_phone: string; receiver_address: string; r_lat: number; r_lng: number;
};

const STEPS = [
  ["accepted", "Accepted"],
  ["on_the_way", "On the way"],
  ["handed_over", "Handed over (code checked)"],
  ["confirmed", "Quantity confirmed"],
] as const;

export default async function DeliveryPage({ params }: PageProps<"/deliveries/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const d = await queryOne<Full>(
    `SELECT d.*, dn.title, dn.food_type, dn.photo, dn.best_before, dn.pickup_address, dn.lat AS p_lat, dn.lng AS p_lng,
            du.org_name AS donor_name, du.phone AS donor_phone,
            ru.org_name AS receiver_name, ru.phone AS receiver_phone, ru.address AS receiver_address,
            ru.lat AS r_lat, ru.lng AS r_lng
     FROM deliveries d
     JOIN donations dn ON dn.id = d.donation_id
     JOIN users du ON du.id = d.donor_id
     JOIN users ru ON ru.id = d.receiver_id
     WHERE d.id = $1`,
    [id],
  );
  const isDonor = d?.donor_id === user.id;
  const isReceiver = d?.receiver_id === user.id;
  if (!d || !(isDonor || isReceiver || user.role === "admin")) notFound();

  const events = await query<{ status: string; note: string | null; created_at: string; org_name: string | null }>(
    `SELECT e.status, e.note, e.created_at, u.org_name FROM delivery_events e
     LEFT JOIN users u ON u.id = e.actor_id WHERE e.delivery_id = $1 ORDER BY e.created_at`,
    [d.id],
  );

  const carrierIsMe = (d.mode === "donor_drop" && isDonor) || (d.mode === "receiver_pickup" && isReceiver);
  const active = d.status === "accepted" || d.status === "on_the_way";
  const stepIndex = d.status === "cancelled" ? -1 : STEPS.findIndex(([s]) => s === d.status);
  const km = distanceKm(d.p_lat, d.p_lng, d.r_lat, d.r_lng);

  return (
    <div className="container-page space-y-6 py-10">
      {d.status !== "confirmed" && d.status !== "cancelled" && <AutoRefresh seconds={20} />}
      <Link href={homeFor(user.role)} className="text-sm text-leaf-700 hover:underline">← Back to dashboard</Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="h-display text-3xl font-semibold text-leaf-900">{d.title} · {d.servings} servings</h1>
          <p className="text-sm text-ink/60">
            {d.donor_name} → {d.receiver_name} · {km.toFixed(1)} km ·{" "}
            {d.mode === "donor_drop" ? "Donor drops off" : "Receiver picks up"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {d.flagged && <span className="badge bg-red-100 text-red-700">Flagged: quantity mismatch</span>}
          <StatusBadge status={d.status} />
        </div>
      </div>

      {/* Progress tracker */}
      {d.status !== "cancelled" && (
        <ol className="card grid gap-4 p-5 sm:grid-cols-4">
          {STEPS.map(([s, label], i) => (
            <li key={s} className="flex items-center gap-3">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${i <= stepIndex ? "bg-leaf-600 text-white" : "bg-black/5 text-ink/40"}`}>
                {i < stepIndex || d.status === "confirmed" ? "✓" : i + 1}
              </span>
              <span className={`text-sm ${i <= stepIndex ? "font-semibold" : "text-ink/50"}`}>{label}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <PinMap
            route
            height={360}
            pins={[
              { lat: d.p_lat, lng: d.p_lng, label: `Pickup: ${d.donor_name}`, color: "saffron" },
              { lat: d.r_lat, lng: d.r_lng, label: `Drop: ${d.receiver_name}`, color: "leaf" },
            ]}
          />
          <div className="grid gap-4 text-sm sm:grid-cols-2">
            <div className="card p-4">
              <div className="text-ink/50">Pickup (donor)</div>
              <div className="font-semibold">{d.donor_name}</div>
              <div>{d.pickup_address}</div>
              {(isReceiver || user.role === "admin") && <a className="text-leaf-700 underline" href={`tel:${d.donor_phone}`}>{d.donor_phone}</a>}
            </div>
            <div className="card p-4">
              <div className="text-ink/50">Drop (receiver)</div>
              <div className="font-semibold">{d.receiver_name}</div>
              <div>{d.receiver_address}</div>
              {(isDonor || user.role === "admin") && <a className="text-leaf-700 underline" href={`tel:${d.receiver_phone}`}>{d.receiver_phone}</a>}
            </div>
          </div>
          <a
            className="btn-ghost"
            target="_blank"
            rel="noreferrer"
            href={`https://www.google.com/maps/dir/?api=1&origin=${d.p_lat},${d.p_lng}&destination=${d.r_lat},${d.r_lng}`}
          >
            Open directions in Google Maps ↗
          </a>
        </div>

        <aside className="space-y-4">
          {/* What to do next */}
          {isReceiver && active && (
            <div className="card border-2 border-leaf-500 p-5 text-center">
              <div className="text-sm text-ink/60">Your handover code</div>
              <div className="my-2 font-mono text-5xl font-bold tracking-[0.3em] text-leaf-700">{d.otp}</div>
              <p className="text-xs text-ink/60">Tell this code to the donor <b>only when the food is in your hands</b>.</p>
            </div>
          )}
          {carrierIsMe && d.status === "accepted" && (
            <form action={markOnTheWay} className="card p-5">
              <input type="hidden" name="delivery_id" value={d.id} />
              <p className="mb-3 text-sm text-ink/70">
                {isDonor ? "Leaving to drop off the food?" : "Leaving to pick up the food?"}
              </p>
              <button className="btn-primary w-full">I&apos;m on my way</button>
            </form>
          )}
          {isDonor && active && <HandoverForm deliveryId={d.id} />}
          {isReceiver && d.status === "handed_over" && <ConfirmForm deliveryId={d.id} servings={d.servings} />}
          {d.status === "confirmed" && (
            <div className="card bg-leaf-50 p-5 text-sm">
              <div className="font-semibold text-leaf-700">Delivered ✓</div>
              Received {d.received_servings} of {d.servings} servings.
              {d.receiver_note && <div className="mt-1 text-ink/70">“{d.receiver_note}”</div>}
            </div>
          )}
          {(isDonor || isReceiver) && active && (
            <form action={cancelDelivery} className="text-center">
              <input type="hidden" name="delivery_id" value={d.id} />
              <button className="text-xs text-red-700 hover:underline">Cancel this delivery</button>
            </form>
          )}

          {d.photo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={d.photo} alt={d.title} className="card w-full object-cover" />
          )}
          <p className="text-xs text-ink/50">
            {d.food_type === "veg" ? "Veg" : "Non-veg"} · best before {fmtDateTime(d.best_before)}
          </p>

          <div className="card p-5">
            <h2 className="mb-3 font-semibold">Activity log</h2>
            <ol className="space-y-3 border-l-2 border-leaf-100 pl-4 text-sm">
              {events.map((e, i) => (
                <li key={i}>
                  <div className="font-medium">{e.note ?? e.status}</div>
                  <div className="text-xs text-ink/50">{fmtDateTime(e.created_at)}{e.org_name ? ` · ${e.org_name}` : ""}</div>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
