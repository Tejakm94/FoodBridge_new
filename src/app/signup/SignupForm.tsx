"use client";

import Image from "next/image";
import { useState } from "react";
import rice from "../../../public/images/rice.jpg";
import care from "../../../public/images/care.jpg";
import { signup } from "@/app/actions/auth";
import { FormMessage, PendingButton, useKeepForm } from "@/components/forms";
import { LocationPicker } from "@/components/Map";
import { DONOR_TYPES, INDIAN_CITIES, RECEIVER_TYPES } from "@/lib/types";

type R = "donor" | "receiver";

export function SignupForm({ initialRole }: { initialRole?: R }) {
  const [role, setRole] = useState<R | undefined>(initialRole);
  const [orgType, setOrgType] = useState("");
  const { state, onSubmit, pending } = useKeepForm(signup);
  const types = role === "receiver" ? RECEIVER_TYPES : DONOR_TYPES;

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-8">
      <section>
        <h2 className="mb-3 font-semibold">1. I am a…</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              ["donor", "Donor", "Hotel, restaurant, convention hall, caterer or venue with surplus food.", "ring-saffron-500", rice],
              ["receiver", "Receiver", "NGO, ashram, orphanage, old-age home or shelter that needs food.", "ring-leaf-500", care],
            ] as const
          ).map(([value, title, text, ring, img]) => (
            <button
              type="button"
              key={value}
              onClick={() => { setRole(value); setOrgType(""); }}
              className={`card cursor-pointer overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-lg ${role === value ? `ring-4 ${ring}` : ""}`}
            >
              <div className="relative h-32">
                <Image src={img} alt="" fill placeholder="blur" sizes="320px" className="object-cover" />
                {role === value && (
                  <span className="absolute top-3 right-3 grid h-7 w-7 place-items-center rounded-full bg-white text-sm font-bold text-leaf-700 shadow">✓</span>
                )}
              </div>
              <div className="p-5">
                <div className="text-lg font-semibold">{title}</div>
                <div className="mt-1 text-sm text-ink/60">{text}</div>
              </div>
            </button>
          ))}
        </div>
        <input type="hidden" name="role" value={role ?? ""} />
      </section>

      {role && (
        <>
          <section className="card space-y-4 p-6">
            <h2 className="font-semibold">2. About your {role === "donor" ? "business" : "organisation"}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Type *</label>
                <select name="org_type" required className="input" value={orgType} onChange={(e) => setOrgType(e.target.value)}>
                  <option value="" disabled>Select…</option>
                  {types.map((t) => <option key={t}>{t}</option>)}
                  <option value="Other">Other (type it)</option>
                </select>
              </div>
              {orgType === "Other" && (
                <div>
                  <label className="label">Please specify *</label>
                  <input name="org_type_other" required maxLength={60} className="input" placeholder="e.g. Temple kitchen" />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="label">{role === "donor" ? "Business name" : "Organisation name"} *</label>
                <input name="org_name" required className="input" />
              </div>
              <div>
                <label className="label">Contact person *</label>
                <input name="contact_name" required className="input" />
              </div>
              <div>
                <label className="label">Phone *</label>
                <input name="phone" required inputMode="tel" className="input" placeholder="10-digit mobile" />
              </div>
              {role === "receiver" ? (
                <>
                  <div>
                    <label className="label">Registration no. / NGO Darpan ID *</label>
                    <input name="reg_number" required className="input" />
                  </div>
                  <div>
                    <label className="label">People you serve daily *</label>
                    <input name="people_served" type="number" min={1} required className="input" />
                  </div>
                </>
              ) : (
                <div className="sm:col-span-2">
                  <label className="label">FSSAI licence no. (optional)</label>
                  <input name="reg_number" className="input" />
                </div>
              )}
            </div>
          </section>

          <section className="card space-y-4 p-6">
            <h2 className="font-semibold">3. Location</h2>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="label">Address *</label>
                <input name="address" required className="input" placeholder="Building, street, area" />
              </div>
              <div>
                <label className="label">City *</label>
                <input name="city" required list="fb-cities" maxLength={60} className="input" placeholder="Type your city" autoComplete="address-level2" />
                <datalist id="fb-cities">
                  {INDIAN_CITIES.map((c) => <option key={c} value={c} />)}
                </datalist>
              </div>
            </div>
            <p className="text-sm text-ink/60">We capture your live location so donors and receivers can find you and FoodBridge can verify you. Please allow location when your browser asks.</p>
            <LocationPicker autoLocate />
          </section>

          <section className="card space-y-4 p-6">
            <h2 className="font-semibold">4. Login details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Email *</label>
                <input name="email" type="email" required autoComplete="email" className="input" />
              </div>
              <div>
                <label className="label">Password * (8+ characters)</label>
                <input name="password" type="password" required minLength={8} autoComplete="new-password" className="input" />
              </div>
            </div>
            {role === "receiver" && (
              <p className="rounded-xl bg-saffron-50 px-4 py-3 text-sm text-saffron-600">
                FoodBridge checks every receiver before they can request food. You can log in right away and
                will be able to post requests once you are approved.
              </p>
            )}
            <FormMessage state={state} />
            <PendingButton pending={pending} className="btn-primary w-full sm:w-auto" pendingText="Creating account…">
              Create account
            </PendingButton>
          </section>
        </>
      )}
    </form>
  );
}
