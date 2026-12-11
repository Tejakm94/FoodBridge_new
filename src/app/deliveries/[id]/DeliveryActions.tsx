"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { confirmReceived, handOver } from "@/app/actions/food";
import { FormMessage, SubmitButton } from "@/components/forms";

/** Keeps the tracking page fresh so both sides see status changes. */
export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(t);
  }, [router, seconds]);
  return null;
}

export function HandoverForm({ deliveryId }: { deliveryId: string }) {
  const [state, action] = useActionState(handOver, undefined);
  return (
    <form action={action} className="card space-y-3 p-5">
      <input type="hidden" name="delivery_id" value={deliveryId} />
      <div className="font-semibold">Hand over the food</div>
      <p className="text-sm text-ink/60">Ask the receiver for the 4-digit code on their screen and type it here.</p>
      <input name="otp" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required placeholder="••••"
        className="input text-center font-mono text-2xl tracking-[0.4em]" />
      <FormMessage state={state} />
      <SubmitButton className="btn-accent w-full" pendingText="Checking…">Confirm handover</SubmitButton>
    </form>
  );
}

export function ConfirmForm({ deliveryId, servings }: { deliveryId: string; servings: number }) {
  const [state, action] = useActionState(confirmReceived, undefined);
  return (
    <form action={action} className="card space-y-3 border-2 border-saffron-400 p-5">
      <input type="hidden" name="delivery_id" value={deliveryId} />
      <div className="font-semibold">How much did you receive?</div>
      <p className="text-sm text-ink/60">The donor sent {servings} servings. Please count honestly; it keeps FoodBridge fair.</p>
      <input name="received_servings" type="number" min={0} required defaultValue={servings} className="input" />
      <textarea name="note" rows={2} maxLength={300} className="input" placeholder="Any comment on quality or quantity (optional)" />
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full" pendingText="Saving…">Confirm received</SubmitButton>
    </form>
  );
}
