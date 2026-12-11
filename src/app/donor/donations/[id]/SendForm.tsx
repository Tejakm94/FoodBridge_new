"use client";

import { useActionState } from "react";
import { allocate } from "@/app/actions/food";
import { FormMessage, SubmitButton } from "@/components/forms";

export function SendForm({ donationId, requestId, max }: { donationId: string; requestId: string; max: number }) {
  const [state, action] = useActionState(allocate, undefined);
  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-3 border-t border-black/5 pt-4">
      <input type="hidden" name="donation_id" value={donationId} />
      <input type="hidden" name="request_id" value={requestId} />
      <div>
        <label className="label text-xs">Servings to send</label>
        <input name="servings" type="number" min={1} max={max} defaultValue={max} required className="input !w-28" />
      </div>
      <div>
        <label className="label text-xs">Who carries it?</label>
        <select name="mode" className="input" defaultValue="donor_drop">
          <option value="donor_drop">We will drop it off</option>
          <option value="receiver_pickup">Receiver picks it up</option>
        </select>
      </div>
      <SubmitButton className="btn-primary" pendingText="Sending…">Send food</SubmitButton>
      {state && <div className="w-full"><FormMessage state={state} /></div>}
    </form>
  );
}
