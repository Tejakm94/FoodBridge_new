import Link from "next/link";
import { getCurrentUser, homeFor } from "@/lib/auth";
import { logout } from "@/app/actions/auth";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-leaf-600 text-white shadow-sm">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 12h18M5 12a7 7 0 0 0 14 0" strokeLinecap="round" />
          <path d="M9 7c0-1.5 1-2 1-3.5M14 7c0-1.5 1-2 1-3.5" strokeLinecap="round" />
        </svg>
      </span>
      <span className="h-display text-xl font-semibold text-leaf-900">
        Food<span className="text-saffron-500">Bridge</span>
      </span>
    </Link>
  );
}

export async function Header() {
  const user = await getCurrentUser();
  return (
    <header className="sticky top-0 z-20 border-b border-black/5 bg-cream/85 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav className="flex items-center gap-2 text-sm">
          {user ? (
            <>
              {user.role === "donor" && (
                <>
                  <Link href="/donor" className="btn-ghost hidden sm:inline-flex">My donations</Link>
                  <Link href="/donor/new" className="btn-accent">Donate food</Link>
                </>
              )}
              {user.role === "receiver" && (
                <>
                  <Link href="/receiver" className="btn-ghost hidden sm:inline-flex">Dashboard</Link>
                  {user.status === "approved" && (
                    <Link href="/receiver/new" className="btn-accent">Request food</Link>
                  )}
                </>
              )}
              {user.role === "admin" && (
                <Link href={homeFor("admin")} className="btn-ghost">Admin dashboard</Link>
              )}
              <span className="hidden max-w-40 truncate text-ink/60 md:inline" title={user.org_name}>
                {user.org_name}
              </span>
              <form action={logout}>
                <button className="btn-ghost">Log out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">Log in</Link>
              <Link href="/signup" className="btn-primary">Join FoodBridge</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
