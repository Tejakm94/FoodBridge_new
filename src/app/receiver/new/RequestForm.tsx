"use client";

import { createRequest } from "@/app/actions/food";
import { FormMessage, PendingButton, useKeepForm } from "@/components/forms";

export function RequestForm({ neededBy, people }: { neededBy: string; people?: number }) {
  const { state, onSubmit, pending } = useKeepForm(createRequest);
  return (
    <form onSubmit={onSubmit} className="card mt-8 grid gap-4 p-6 sm:grid-cols-2">
      <div>
        <label className="label">Servings needed *</label>
        <input name="servings" type="number" min={1} max={10000} required defaultValue={people} className="input" />
      </div>
      <div>
        <label className="label">Food preference *</label>
        <select name="food_pref" className="input" defaultValue="any">
          <option value="any">Veg or non-veg</option>
          <option value="veg">Veg only</option>
          <option value="nonveg">Non-veg</option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="label">Needed by *</label>
        <input name="needed_by" type="datetime-local" required defaultValue={neededBy} className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Notes for donors</label>
        <textarea name="notes" rows={2} maxLength={300} className="input" placeholder="e.g. Dinner for 60 children. We can pick up within 5 km." />
      </div>
      <div className="sm:col-span-2 space-y-3">
        <FormMessage state={state} />
        <PendingButton pending={pending} className="btn-accent !px-7 !py-3" pendingText="Posting…">Post request</PendingButton>
      </div>
    </form>
  );
}
