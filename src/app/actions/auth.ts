"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { query, queryOne, newId } from "@/lib/db";
import { createSession, destroySession, homeFor } from "@/lib/auth";
import { DONOR_TYPES, RECEIVER_TYPES, type Role } from "@/lib/types";

export type FormState = { error?: string; ok?: string } | undefined;

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function signup(_: FormState, form: FormData): Promise<FormState> {
  const role = str(form, "role") as Role;
  if (role !== "donor" && role !== "receiver") return { error: "Choose Donor or Receiver." };

  let orgType = str(form, "org_type");
  if (orgType === "Other") orgType = str(form, "org_type_other");
  const allowed: readonly string[] = role === "donor" ? DONOR_TYPES : RECEIVER_TYPES;
  if (!orgType) return { error: "Tell us what type of organisation you are." };
  if (!allowed.includes(orgType) && orgType.length > 60) return { error: "Organisation type is too long." };

  const orgName = str(form, "org_name");
  const contact = str(form, "contact_name");
  const email = str(form, "email").toLowerCase();
  const phone = str(form, "phone");
  const password = String(form.get("password") ?? "");
  const address = str(form, "address");
  const city = str(form, "city");
  const lat = Number(form.get("lat"));
  const lng = Number(form.get("lng"));
  const locSource = str(form, "location_source");
  const locAccuracy = Number(form.get("location_accuracy"));
  const regNumber = str(form, "reg_number");
  const people = Number(form.get("people_served"));

  if (!orgName || !contact || !address || !city) return { error: "Please fill in all required fields." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  if (!/^[0-9+\-\s]{10,15}$/.test(phone)) return { error: "Enter a valid phone number." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0 || lng === 0)
    return { error: "Please allow live location (tap “Capture live location”), or drop your pin on the map." };
  if (!["gps", "adjusted", "manual"].includes(locSource)) return { error: "Please capture your location." };
  if (role === "receiver") {
    if (!regNumber) return { error: "Registration / Darpan ID is required for receivers." };
    if (!Number.isInteger(people) || people < 1) return { error: "Enter how many people you serve." };
  }

  if (await queryOne(`SELECT id FROM users WHERE email = $1`, [email]))
    return { error: "An account with this email already exists. Please log in." };

  const id = newId();
  await query(
    `INSERT INTO users (id, role, org_name, org_type, contact_name, email, phone, password_hash,
       address, city, lat, lng, reg_number, people_served, status, location_source, location_accuracy)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
    [
      id, role, orgName, orgType, contact, email, phone, await bcrypt.hash(password, 10),
      address, city, lat, lng, role === "receiver" ? regNumber : regNumber || null,
      role === "receiver" ? people : null,
      // Receivers are verified by the admin before they can request food.
      role === "receiver" ? "pending" : "approved",
      locSource,
      locSource === "gps" && Number.isFinite(locAccuracy) && locAccuracy > 0 ? Math.round(locAccuracy) : null,
    ],
  );
  await createSession(id);
  redirect(homeFor(role));
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const email = str(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const user = await queryOne<{ id: string; role: Role; status: string; password_hash: string }>(
    `SELECT id, role, status, password_hash FROM users WHERE email = $1`,
    [email],
  );
  if (!user || !(await bcrypt.compare(password, user.password_hash)))
    return { error: "Wrong email or password." };
  if (user.status === "blocked") return { error: "This account has been blocked. Contact FoodBridge." };
  await createSession(user.id);
  redirect(homeFor(user.role));
}

export async function logout() {
  await destroySession();
  redirect("/");
}
