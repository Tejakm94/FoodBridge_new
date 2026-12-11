"use server";

import { randomInt } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { query, queryOne, newId } from "@/lib/db";
import { requireRole, requireUser } from "@/lib/auth";
import { fromLocalInput } from "@/lib/format";
import type { Delivery, Donation, FoodRequest } from "@/lib/types";
import type { FormState } from "./auth";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const MAX_PHOTO_CHARS = 1_400_000; // ~1 MB image after base64

async function logEvent(deliveryId: string, status: string, actorId: string | null, note?: string) {
  await query(
    `INSERT INTO delivery_events (id, delivery_id, status, actor_id, note) VALUES ($1,$2,$3,$4,$5)`,
    [newId(), deliveryId, status, actorId, note ?? null],
  );
}

/* ----------------------------- Donor ----------------------------- */

export async function createDonation(_: FormState, form: FormData): Promise<FormState> {
  const donor = await requireRole("donor");
  const title = str(form, "title");
  const description = str(form, "description");
  const foodType = str(form, "food_type");
  const servings = Number(form.get("servings"));
  const cookedAt = fromLocalInput(str(form, "cooked_at"));
  const bestBefore = fromLocalInput(str(form, "best_before"));
  const photo = str(form, "photo");
  const address = str(form, "pickup_address") || donor.address;
  const lat = Number(form.get("lat")) || donor.lat;
  const lng = Number(form.get("lng")) || donor.lng;

  if (!title) return { error: "Give the food a short name, e.g. “Veg biryani and raita”." };
  if (foodType !== "veg" && foodType !== "nonveg") return { error: "Choose veg or non-veg." };
  if (!Number.isInteger(servings) || servings < 1 || servings > 10000)
    return { error: "Servings must be a whole number between 1 and 10,000." };
  if (!cookedAt || !bestBefore) return { error: "Enter when it was cooked and when it should be eaten by." };
  if (bestBefore <= new Date()) return { error: "“Best before” must be in the future." };
  if (bestBefore <= cookedAt) return { error: "“Best before” must be after the cooking time." };
  if (!photo.startsWith("data:image/")) return { error: "Please add a photo of the food." };
  if (photo.length > MAX_PHOTO_CHARS) return { error: "Photo is too large. Try a smaller picture." };

  const id = newId();
  await query(
    `INSERT INTO donations (id, donor_id, title, description, food_type, servings_total, servings_left,
       photo, cooked_at, best_before, pickup_address, lat, lng)
     VALUES ($1,$2,$3,$4,$5,$6,$6,$7,$8,$9,$10,$11,$12)`,
    [id, donor.id, title, description || null, foodType, servings, photo,
      cookedAt.toISOString(), bestBefore.toISOString(), address, lat, lng],
  );
  redirect(`/donor/donations/${id}`);
}

/** Donor sends part (or all) of a donation to one receiver's request. */
export async function allocate(_: FormState, form: FormData): Promise<FormState> {
  const donor = await requireRole("donor");
  const donationId = str(form, "donation_id");
  const requestId = str(form, "request_id");
  const servings = Number(form.get("servings"));
  const mode = str(form, "mode");
  if (mode !== "donor_drop" && mode !== "receiver_pickup") return { error: "Choose who carries the food." };
  if (!Number.isInteger(servings) || servings < 1) return { error: "Enter how many servings to send." };

  const donation = await queryOne<Donation>(`SELECT * FROM donations WHERE id = $1 AND donor_id = $2`, [
    donationId, donor.id,
  ]);
  if (!donation || donation.status === "cancelled") return { error: "Donation not found." };
  if (new Date(donation.best_before) <= new Date()) return { error: "This food is past its best-before time." };

  const request = await queryOne<FoodRequest & { receiver_status: string }>(
    `SELECT r.*, u.status AS receiver_status FROM food_requests r JOIN users u ON u.id = r.receiver_id
     WHERE r.id = $1`,
    [requestId],
  );
  if (!request || request.status !== "open" || request.receiver_status !== "approved")
    return { error: "This request is no longer open." };
  if (request.food_pref !== "any" && request.food_pref !== donation.food_type)
    return { error: "This receiver asked for a different food type." };

  // Take servings from the donation only if they are still there (safe if two people click at once).
  const took = await query(
    `UPDATE donations SET servings_left = servings_left - $1,
            status = CASE WHEN servings_left - $1 = 0 THEN 'allocated' ELSE status END
     WHERE id = $2 AND servings_left >= $1 AND status = 'available' RETURNING id`,
    [servings, donation.id],
  );
  if (!took.length) return { error: `Only ${donation.servings_left} servings are left in this donation.` };

  const reserved = await query(
    `UPDATE food_requests SET servings_committed = servings_committed + $1,
            status = CASE WHEN servings_committed + $1 >= servings_needed THEN 'fulfilled' ELSE status END
     WHERE id = $2 AND status = 'open' AND servings_needed - servings_committed >= $1 RETURNING id`,
    [servings, request.id],
  );
  if (!reserved.length) {
    // Give the servings back to the donation.
    await query(
      `UPDATE donations SET servings_left = servings_left + $1, status = 'available' WHERE id = $2`,
      [servings, donation.id],
    );
    return { error: "The receiver needs fewer servings than that now. Refresh and try again." };
  }

  const deliveryId = newId();
  await query(
    `INSERT INTO deliveries (id, donation_id, request_id, donor_id, receiver_id, servings, mode, otp)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [deliveryId, donation.id, request.id, donor.id, request.receiver_id, servings, mode,
      String(randomInt(1000, 10000))],
  );
  await logEvent(deliveryId, "accepted", donor.id,
    mode === "donor_drop" ? "Donor will drop off the food" : "Receiver will pick up the food");
  redirect(`/deliveries/${deliveryId}`);
}

export async function cancelDonation(form: FormData) {
  const donor = await requireRole("donor");
  const id = str(form, "donation_id");
  // Only the servings not yet sent are withdrawn; active deliveries continue.
  await query(
    `UPDATE donations SET status = 'cancelled', servings_left = 0 WHERE id = $1 AND donor_id = $2`,
    [id, donor.id],
  );
  revalidatePath("/donor");
  redirect("/donor");
}

/* ---------------------------- Receiver ---------------------------- */

export async function createRequest(_: FormState, form: FormData): Promise<FormState> {
  const receiver = await requireRole("receiver");
  if (receiver.status !== "approved")
    return { error: "Your account is waiting for FoodBridge to verify it." };
  const servings = Number(form.get("servings"));
  const pref = str(form, "food_pref");
  const neededBy = fromLocalInput(str(form, "needed_by"));
  const notes = str(form, "notes");

  if (!Number.isInteger(servings) || servings < 1 || servings > 10000)
    return { error: "Servings must be a whole number between 1 and 10,000." };
  if (!["veg", "nonveg", "any"].includes(pref)) return { error: "Choose a food preference." };
  if (!neededBy || neededBy <= new Date()) return { error: "“Needed by” must be in the future." };

  const open = await queryOne<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM food_requests WHERE receiver_id = $1 AND status = 'open'`,
    [receiver.id],
  );
  if ((open?.n ?? 0) >= 3) return { error: "You already have 3 open requests. Close one before adding more." };

  await query(
    `INSERT INTO food_requests (id, receiver_id, servings_needed, food_pref, needed_by, notes)
     VALUES ($1,$2,$3,$4,$5,$6)`,
    [newId(), receiver.id, servings, pref, neededBy.toISOString(), notes || null],
  );
  redirect("/receiver");
}

export async function cancelRequest(form: FormData) {
  const receiver = await requireRole("receiver");
  await query(
    `UPDATE food_requests SET status = 'cancelled' WHERE id = $1 AND receiver_id = $2 AND status = 'open'`,
    [str(form, "request_id"), receiver.id],
  );
  revalidatePath("/receiver");
}

/* ---------------------------- Delivery ---------------------------- */

async function loadDeliveryFor(id: string, userId: string) {
  return queryOne<Delivery>(
    `SELECT * FROM deliveries WHERE id = $1 AND (donor_id = $2 OR receiver_id = $2)`,
    [id, userId],
  );
}

/** Whoever is carrying the food marks that they have set off. */
export async function markOnTheWay(form: FormData) {
  const user = await requireUser();
  const d = await loadDeliveryFor(str(form, "delivery_id"), user.id);
  if (!d || d.status !== "accepted") return;
  const carrier = d.mode === "donor_drop" ? d.donor_id : d.receiver_id;
  if (user.id !== carrier) return;
  await query(`UPDATE deliveries SET status = 'on_the_way', updated_at = now() WHERE id = $1`, [d.id]);
  await logEvent(d.id, "on_the_way", user.id,
    d.mode === "donor_drop" ? "Donor is on the way" : "Receiver is on the way to pick up");
  revalidatePath(`/deliveries/${d.id}`);
}

/** At handover the donor types the 4-digit code that only the receiver can see. */
export async function handOver(_: FormState, form: FormData): Promise<FormState> {
  const donor = await requireRole("donor");
  const d = await loadDeliveryFor(str(form, "delivery_id"), donor.id);
  if (!d || d.donor_id !== donor.id) return { error: "Delivery not found." };
  if (d.status !== "accepted" && d.status !== "on_the_way") return { error: "This delivery is already handed over." };
  if (str(form, "otp") !== d.otp) return { error: "Wrong handover code. Ask the receiver for the code on their screen." };
  await query(`UPDATE deliveries SET status = 'handed_over', updated_at = now() WHERE id = $1`, [d.id]);
  await logEvent(d.id, "handed_over", donor.id, "Handover code verified");
  revalidatePath(`/deliveries/${d.id}`);
  return { ok: "Handover confirmed. Thank you!" };
}

/** Receiver confirms how much actually arrived. A shortfall is flagged for the admin. */
export async function confirmReceived(_: FormState, form: FormData): Promise<FormState> {
  const receiver = await requireRole("receiver");
  const d = await loadDeliveryFor(str(form, "delivery_id"), receiver.id);
  if (!d || d.receiver_id !== receiver.id) return { error: "Delivery not found." };
  if (d.status !== "handed_over") return { error: "You can confirm only after the handover code is used." };
  const got = Number(form.get("received_servings"));
  const note = str(form, "note");
  if (!Number.isInteger(got) || got < 0 || got > d.servings * 2) return { error: "Enter the servings you received." };
  const flagged = got < d.servings;
  await query(
    `UPDATE deliveries SET status = 'confirmed', received_servings = $1, receiver_note = $2, flagged = $3,
       updated_at = now() WHERE id = $4`,
    [got, note || null, flagged, d.id],
  );
  await logEvent(d.id, "confirmed", receiver.id,
    flagged ? `Received ${got} of ${d.servings} servings — flagged for review` : `Received ${got} servings`);
  revalidatePath(`/deliveries/${d.id}`);
  return { ok: "Thank you for confirming!" };
}

export async function cancelDelivery(form: FormData) {
  const user = await requireUser();
  const d = await loadDeliveryFor(str(form, "delivery_id"), user.id);
  if (!d || (d.status !== "accepted" && d.status !== "on_the_way")) return;
  const done = await query(
    `UPDATE deliveries SET status = 'cancelled', updated_at = now()
     WHERE id = $1 AND status IN ('accepted','on_the_way') RETURNING id`,
    [d.id],
  );
  if (!done.length) return;
  // Return the servings to the donation (if still in date) and reopen the request.
  await query(
    `UPDATE donations SET servings_left = servings_left + $1, status = 'available'
     WHERE id = $2 AND status <> 'cancelled' AND best_before > now()`,
    [d.servings, d.donation_id],
  );
  await query(
    `UPDATE food_requests SET servings_committed = GREATEST(servings_committed - $1, 0),
       status = CASE WHEN status = 'fulfilled' THEN 'open' ELSE status END
     WHERE id = $2`,
    [d.servings, d.request_id],
  );
  await logEvent(d.id, "cancelled", user.id, `Cancelled by ${user.role}`);
  revalidatePath(`/deliveries/${d.id}`);
}

/* ----------------------------- Admin ----------------------------- */

export async function setUserStatus(form: FormData) {
  await requireRole("admin");
  const status = str(form, "status");
  if (!["approved", "blocked", "pending"].includes(status)) return;
  await query(`UPDATE users SET status = $1 WHERE id = $2 AND role <> 'admin'`, [status, str(form, "user_id")]);
  revalidatePath("/admin");
}

export async function resolveFlag(form: FormData) {
  const admin = await requireRole("admin");
  const id = str(form, "delivery_id");
  await query(`UPDATE deliveries SET flagged = false WHERE id = $1`, [id]);
  await logEvent(id, "reviewed", admin.id, "Reviewed by admin");
  revalidatePath("/admin");
}
