"use client";

import { createDonation } from "@/app/actions/food";
import { FormMessage, PendingButton, PhotoInput, useKeepForm } from "@/components/forms";
import { LocationPicker } from "@/components/Map";

type Defaults = { cookedAt: string; bestBefore: string; address: string; lat: number; lng: number };

export function DonationForm({ defaults }: { defaults: Defaults }) {
  const { state, onSubmit, pending } = useKeepForm(createDonation);
  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-6">
      <section className="card space-y-4 p-6">
        <h2 className="font-semibold">Food photo *</h2>
        <PhotoInput />
      </section>

      <section className="card grid gap-4 p-6 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">What food is it?</h2>
        <div className="sm:col-span-2">
          <label className="label">Food name *</label>
          <input name="title" required maxLength={120} className="input" placeholder="e.g. Veg biryani, raita and sweet" />
        </div>
        <div>
          <label className="label">Veg / Non-veg *</label>
          <select name="food_type" required className="input" defaultValue="veg">
            <option value="veg">Veg</option>
            <option value="nonveg">Non-veg</option>
          </select>
        </div>
        <div>
          <label className="label">Quantity (servings / plates) *</label>
          <input name="servings" type="number" min={1} max={10000} required className="input" placeholder="e.g. 45" />
        </div>
        <div>
          <label className="label">Cooked at *</label>
          <input name="cooked_at" type="datetime-local" required className="input" defaultValue={defaults.cookedAt} />
        </div>
        <div>
          <label className="label">Best before (eat by) *</label>
          <input name="best_before" type="datetime-local" required className="input" defaultValue={defaults.bestBefore} />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Notes (packing, allergens, containers)</label>
          <textarea name="description" rows={2} maxLength={500} className="input" placeholder="Packed in 5 large vessels. Contains nuts." />
        </div>
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="font-semibold">Pickup location</h2>
        <input name="pickup_address" className="input" defaultValue={defaults.address} />
        <LocationPicker initial={{ lat: defaults.lat, lng: defaults.lng }} height={240} />
      </section>

      <FormMessage state={state} />
      <PendingButton pending={pending} className="btn-accent !px-7 !py-3" pendingText="Posting…">
        Post food &amp; find receivers →
      </PendingButton>
    </form>
  );
}
