import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { SignupForm } from "./SignupForm";
import give from "../../../public/images/give.jpg";

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  const { role } = await searchParams;
  return (
    <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="hidden lg:block">
        <div className="sticky top-16 isolate h-[calc(100vh-4rem)] overflow-hidden">
          <Image src={give} alt="An elder placing food into a child's cupped hands" fill priority placeholder="blur" sizes="42vw" className="-z-10 object-cover" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-leaf-900/95 via-leaf-900/50 to-leaf-900/10" />
          <div className="flex h-full flex-col justify-end p-12 text-white">
            <h2 className="h-display text-4xl leading-tight font-semibold">Join the bridge between surplus and need.</h2>
            <ul className="mt-6 space-y-3 text-white/85">
              <li>① Create your account</li>
              <li>② Share your live location so people can find you</li>
              <li>③ Donate or request food, and track every plate</li>
            </ul>
          </div>
        </div>
      </aside>
      <div className="px-6 py-12 md:px-12">
        <div className="mx-auto max-w-2xl">
          <h1 className="h-display text-4xl font-semibold text-leaf-900 md:text-5xl">Join FoodBridge</h1>
          <p className="mt-2 text-ink/70">Create your account first. You&apos;ll use it to log in every time.</p>
          <SignupForm initialRole={role === "receiver" ? "receiver" : role === "donor" ? "donor" : undefined} />
          <p className="mt-6 text-center text-sm text-ink/60">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-leaf-700 hover:underline">Log in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
