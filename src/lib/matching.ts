import "server-only";
import { query } from "./db";
import type { Donation } from "./types";

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export type Match = {
  request_id: string;
  receiver_id: string;
  org_name: string;
  org_type: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  people_served: number | null;
  servings_needed: number;
  servings_committed: number;
  remaining: number;
  food_pref: string;
  needed_by: string;
  notes: string | null;
  received_24h: number;
  distanceKm: number;
  canGive: number;
  score: number;
  reasons: string[];
};

/**
 * Ranks open requests for one donation.
 *  - Fairness (35%): receivers who got less food in the last 24h (per person they serve) come first.
 *    A receiver that was already served drops down the list.
 *  - Distance (25%): cooked food spoils, so nearer is better.
 *  - Size fit (20%): how well this donation's quantity fits what is still needed.
 *  - Urgency (20%): requests needed sooner come first.
 * Part deliveries are allowed: 45 servings can go to a request for 100; the rest stays open for others.
 */
export async function findMatches(donation: Donation): Promise<Match[]> {
  const rows = await query<Omit<Match, "distanceKm" | "canGive" | "score" | "reasons" | "remaining">>(
    `SELECT r.id AS request_id, u.id AS receiver_id, u.org_name, u.org_type, u.address, u.city, u.lat, u.lng,
            u.people_served, r.servings_needed, r.servings_committed, r.food_pref, r.needed_by, r.notes,
            COALESCE((SELECT SUM(d.servings) FROM deliveries d
                      WHERE d.receiver_id = u.id AND d.status <> 'cancelled'
                        AND d.created_at > now() - interval '24 hours'), 0)::int AS received_24h
     FROM food_requests r JOIN users u ON u.id = r.receiver_id
     WHERE r.status = 'open' AND u.status = 'approved'
       AND r.servings_committed < r.servings_needed
       AND r.needed_by > now()
       AND r.food_pref IN ($1, 'any')
       AND NOT EXISTS (SELECT 1 FROM deliveries d2
                       WHERE d2.donation_id = $2 AND d2.request_id = r.id AND d2.status <> 'cancelled')`,
    [donation.food_type, donation.id],
  );

  const now = Date.now();
  return rows
    .map((r) => {
      const remaining = r.servings_needed - r.servings_committed;
      const dist = distanceKm(donation.lat, donation.lng, r.lat, r.lng);
      const canGive = Math.min(donation.servings_left, remaining);
      const people = Math.max(r.people_served ?? remaining, 1);
      const hoursLeft = Math.max((new Date(r.needed_by).getTime() - now) / 3600_000, 0);

      const fairness = 1 / (1 + r.received_24h / people);
      const distance = 1 / (1 + dist / 5);
      const fit = canGive / Math.max(donation.servings_left, remaining);
      const urgency = 1 / (1 + hoursLeft / 6);
      const score = 0.35 * fairness + 0.25 * distance + 0.2 * fit + 0.2 * urgency;

      const reasons: string[] = [];
      if (r.received_24h === 0) reasons.push("Nothing received in last 24h");
      else reasons.push(`Already got ${r.received_24h} servings today`);
      if (canGive >= remaining) reasons.push(`You can cover the full ${remaining}`);
      else reasons.push(`Covers ${canGive} of ${remaining} still needed`);
      if (hoursLeft < 3) reasons.push("Needed very soon");

      return { ...r, remaining, distanceKm: dist, canGive, score, reasons };
    })
    .sort((a, b) => b.score - a.score);
}
