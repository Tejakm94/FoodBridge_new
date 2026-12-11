import { requireRole } from "@/lib/auth";
import { toLocalInput } from "@/lib/format";
import { DonationForm } from "./DonationForm";

export default async function NewDonationPage() {
  const donor = await requireRole("donor");
  const now = new Date();
  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="h-display text-4xl font-semibold text-leaf-900">Donate surplus food</h1>
      <p className="mt-2 text-ink/60">
        Add a photo and the number of servings. Next you&apos;ll see which receivers need it.
      </p>
      <DonationForm
        defaults={{
          cookedAt: toLocalInput(new Date(now.getTime() - 30 * 60000)),
          bestBefore: toLocalInput(new Date(now.getTime() + 4 * 3600_000)),
          address: donor.address,
          lat: donor.lat,
          lng: donor.lng,
        }}
      />
    </div>
  );
}
