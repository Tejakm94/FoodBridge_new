"use client";

import Image from "next/image";
import { useEffect, useLayoutEffect, useState } from "react";
import handsHero from "../../public/images/hands-hero.jpg";

const KEY = "fb_intro_seen";

/**
 * Full-screen opening image (an adult hand holding a child's hand) shown once per browser session,
 * then fades into the home page. Tap to skip. Skipped entirely for reduced-motion users.
 * An inline script marks <html data-intro-seen> before first paint so repeat visits never flash it.
 */
export function IntroSplash() {
  const [phase, setPhase] = useState<"show" | "leaving" | "gone">("show");

  // Layout effect runs before the browser paints, so a client-side return to the home page
  // (where the inline script does not run again) never flashes the intro.
  useLayoutEffect(() => {
    let seen = document.documentElement.hasAttribute("data-intro-seen");
    try {
      if (!seen && sessionStorage.getItem(KEY)) {
        document.documentElement.setAttribute("data-intro-seen", "");
        seen = true;
      }
    } catch {}
    // Already seen this visit: CSS keeps it hidden ([data-intro-seen]); nothing to do.
    if (seen) return;
    document.body.style.overflow = "hidden";
    const leave = setTimeout(() => setPhase("leaving"), 2600);
    const done = setTimeout(() => setPhase("gone"), 3400);
    return () => {
      clearTimeout(leave);
      clearTimeout(done);
      document.body.style.overflow = "";
    };
  }, []);

  // Remember it only once it has actually been shown (starting to leave), so the intro is never
  // marked as seen before the visitor sees it.
  useEffect(() => {
    if (phase === "show") return;
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {}
    if (phase === "gone") document.body.style.overflow = "";
  }, [phase]);

  const skip = () => {
    setPhase("leaving");
    setTimeout(() => setPhase("gone"), 600);
  };

  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html: `try{if(sessionStorage.getItem('${KEY}')||matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.setAttribute('data-intro-seen','')}}catch(e){}`,
        }}
      />
      {phase !== "gone" && (
        <div
          role="dialog"
          aria-label="Welcome to FoodBridge"
          onClick={skip}
          className={`fb-intro fixed inset-0 z-50 cursor-pointer bg-[#0b0a09] transition-opacity duration-700 ${phase === "leaving" ? "opacity-0" : "opacity-100"}`}
        >
          <Image src={handsHero} alt="An adult's hand holding a child's hand" fill priority placeholder="blur" sizes="100vw" className="fb-intro-zoom object-cover object-[70%_center]" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/30 to-transparent" />
          <div className="relative flex h-full flex-col justify-center px-8 md:px-20">
            <div className="fb-fade-up h-display text-3xl font-semibold text-white md:text-4xl" style={{ animationDelay: "0.2s" }}>
              Food<span className="text-saffron-400">Bridge</span>
            </div>
            <p className="fb-fade-up h-display mt-5 max-w-xl text-4xl leading-tight text-white md:text-6xl" style={{ animationDelay: "0.6s" }}>
              No child should
              <br />
              <span className="italic text-saffron-200">sleep hungry.</span>
            </p>
            <p className="fb-fade-up mt-5 text-sm tracking-widest text-white/60 uppercase" style={{ animationDelay: "1.1s" }}>
              Tap anywhere to continue
            </p>
          </div>
        </div>
      )}
    </>
  );
}
