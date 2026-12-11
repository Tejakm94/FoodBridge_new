import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { LoginForm } from "./LoginForm";
import handsHero from "../../../public/images/hands-hero.jpg";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(homeFor(user.role));
  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      <div className="relative isolate hidden overflow-hidden lg:block">
        <Image src={handsHero} alt="An adult's hand holding a child's hand" fill priority placeholder="blur" sizes="50vw" className="-z-10 object-cover object-[70%_center]" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
        <div className="flex h-full flex-col justify-end p-12 text-white">
          <p className="h-display max-w-md text-4xl leading-tight font-semibold">
            “Annadanam mahadanam.”
          </p>
          <p className="mt-3 max-w-md text-white/75">
            Giving food is the greatest gift. Every plate you share through FoodBridge reaches someone who needs it.
          </p>
        </div>
      </div>
      <div className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md">
          <h1 className="h-display text-4xl font-semibold text-leaf-900">Welcome back</h1>
          <p className="mt-2 text-ink/60">Log in as a donor, receiver or admin.</p>
          <LoginForm />
          <p className="mt-8 text-center text-sm text-ink/60">
            New to FoodBridge?{" "}
            <Link href="/signup" className="font-semibold text-leaf-700 hover:underline">Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
