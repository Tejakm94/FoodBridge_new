import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { toLocalInput, nowMs } from "@/lib/format";
import { RequestForm } from "./RequestForm";

export default async function NewRequestPage() {
  const me = await requireRole("receiver");
  if (me.status !== "approved") redirect("/receiver");
  return (
    <div className="container-page max-w-2xl py-10">
      <h1 className="h-display text-4xl font-semibold text-leaf-900">Request food</h1>
      <p className="mt-2 text-ink/60">
        Tell donors how many servings you need. Several donors can each send part of it until you&apos;re covered.
      </p>
      <RequestForm neededBy={toLocalInput(new Date(nowMs() + 6 * 3600_000))} people={me.people_served ?? undefined} />
    </div>
  );
}
