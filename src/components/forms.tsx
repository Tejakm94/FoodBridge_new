"use client";

import { startTransition, useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

export function SubmitButton({
  children,
  pendingText = "Please wait…",
  className = "btn-primary",
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? pendingText : children}
    </button>
  );
}

export function FormMessage({ state }: { state?: { error?: string; ok?: string } }) {
  if (state?.error)
    return <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{state.error}</p>;
  if (state?.ok)
    return <p className="rounded-xl bg-leaf-50 px-4 py-3 text-sm text-leaf-700" role="status">{state.ok}</p>;
  return null;
}

/** Picks a photo, shrinks it in the browser (max 1000px JPEG) and stores it in a hidden input. */
export function PhotoInput({ name = "photo" }: { name?: string }) {
  const [dataUrl, setDataUrl] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      setDataUrl(canvas.toDataURL("image/jpeg", 0.78));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed border-leaf-200 bg-leaf-50/60 p-4 text-center text-sm text-leaf-700 transition hover:bg-leaf-50">
        {dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={dataUrl} alt="Food preview" className="max-h-56 rounded-xl object-cover" />
        ) : (
          <>
            <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.6">
              <rect x="3" y="5" width="18" height="14" rx="3" />
              <circle cx="12" cy="12" r="3.2" />
              <path d="M8 5l1.5-2h5L16 5" />
            </svg>
            <span className="font-medium">{busy ? "Preparing photo…" : "Take or upload a photo of the food"}</span>
            <span className="text-xs text-ink/50">JPG or PNG. It is resized automatically.</span>
          </>
        )}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </label>
      {dataUrl && (
        <button type="button" className="mt-2 text-xs text-ink/60 underline" onClick={() => setDataUrl("")}>
          Remove photo
        </button>
      )}
      <input type="hidden" name={name} value={dataUrl} />
    </div>
  );
}

type Act<S> = (state: S, form: FormData) => Promise<S>;

/**
 * Like useActionState, but the form keeps what the user typed when the server returns an error
 * (React resets uncontrolled fields after a form action by default).
 */
export function useKeepForm<S>(action: Act<S | undefined>) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => dispatch(data));
  };
  return { state, onSubmit, pending };
}

export function PendingButton({
  pending,
  children,
  pendingText = "Please wait…",
  className = "btn-primary",
}: {
  pending: boolean;
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
}) {
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? pendingText : children}
    </button>
  );
}
