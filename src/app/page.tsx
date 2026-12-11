import Image from "next/image";
import Link from "next/link";
import { queryOne } from "@/lib/db";
import { fmtNum } from "@/lib/format";
import { IntroSplash } from "@/components/IntroSplash";
import handsHero from "../../public/images/hands-hero.jpg";
import kidsMeal from "../../public/images/kids-meal.jpg";
import kidsEating from "../../public/images/kids-eating.jpg";
import kidsSmiling from "../../public/images/kids-smiling.jpg";
import kidsFriends from "../../public/images/kids-friends.jpg";
import kidsBench from "../../public/images/kids-bench.jpg";
import kidsTogether from "../../public/images/kids-together.jpg";
import kidsGroup from "../../public/images/kids-group.jpg";
import kidsSchool from "../../public/images/kids-school.jpg";
import together from "../../public/images/together.jpg";
import rice from "../../public/images/rice.jpg";
import bowl from "../../public/images/bowl.jpg";
import spices from "../../public/images/spices.jpg";

async function getImpact() {
  try {
    return await queryOne<{ meals: number; receivers: number; donors: number; cities: number }>(
      `SELECT
         COALESCE((SELECT SUM(COALESCE(received_servings, servings)) FROM deliveries
                   WHERE status IN ('handed_over','confirmed')), 0)::int AS meals,
         (SELECT COUNT(*) FROM users WHERE role = 'receiver' AND status = 'approved')::int AS receivers,
         (SELECT COUNT(*) FROM users WHERE role = 'donor' AND status = 'approved')::int AS donors,
         (SELECT COUNT(DISTINCT lower(city)) FROM users WHERE role IN ('donor','receiver') AND status = 'approved')::int AS cities`,
    );
  } catch {
    return null;
  }
}

export default async function Home() {
  const impact = await getImpact();

  return (
    <>
      <IntroSplash />

      {/* ------------------------------------------------ Hero */}
      <section className="relative isolate overflow-hidden bg-[#0b0a09]">
        <Image
          src={handsHero}
          alt="An adult's hand gently holding a child's hand"
          fill
          priority
          placeholder="blur"
          sizes="100vw"
          className="-z-10 object-cover object-[72%_center] opacity-95"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-black/85 via-black/55 to-black/5" />
        <div className="absolute -bottom-24 -left-24 -z-10 h-96 w-96 rounded-full bg-saffron-500/25 blur-3xl" />

        <div className="container-page flex min-h-[88vh] flex-col justify-center py-24">
          <div className="max-w-4xl text-white">
            <p className="fb-fade-up text-sm font-semibold tracking-[0.25em] text-saffron-200 uppercase" style={{ animationDelay: ".1s" }}>
              Surplus food · Shared with care · Across India
            </p>
            <h1 className="fb-fade-up h-display mt-6 text-5xl leading-[1.04] font-semibold md:text-6xl xl:text-7xl" style={{ animationDelay: ".25s" }}>
              <span className="block">Every hand that gives</span>
              <span className="block italic text-saffron-400">feeds a life.</span>
            </h1>
            <p className="fb-fade-up mt-7 max-w-lg text-lg leading-relaxed text-white/80" style={{ animationDelay: ".4s" }}>
              Hotels, wedding halls and caterers share their surplus food. Orphanages, ashrams and NGOs
              receive it, fresh and tracked to the last plate.
            </p>
            <div className="fb-fade-up mt-10 flex flex-wrap gap-3" style={{ animationDelay: ".55s" }}>
              <Link href="/signup?role=donor" className="btn-accent !px-8 !py-4 text-base shadow-xl shadow-saffron-600/30">
                Donate food
              </Link>
              <Link href="/signup?role=receiver" className="btn !px-8 !py-4 text-base border border-white/40 bg-white/10 text-white backdrop-blur hover:bg-white/20">
                Request food
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Impact */}
      <section className="container-page relative z-10 -mt-14">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl bg-saffron-100 shadow-2xl shadow-saffron-900/10 md:grid-cols-4">
          {[
            ["Meals shared", impact?.meals ?? 0],
            ["Receivers", impact?.receivers ?? 0],
            ["Food donors", impact?.donors ?? 0],
            ["Cities", impact?.cities ?? 0],
          ].map(([label, value]) => (
            <div key={label as string} className="bg-white px-6 py-8 text-center">
              <div className="h-display text-4xl font-semibold text-saffron-600 md:text-5xl">{fmtNum(value as number)}</div>
              <div className="mt-1 text-sm tracking-wide text-ink/55">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ The children */}
      <section className="container-page pt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-[0.25em] text-saffron-600 uppercase">Who we feed</p>
          <h2 className="h-display mt-4 text-4xl leading-[1.1] font-semibold md:text-5xl">
            Every child deserves
            <span className="block italic text-saffron-600">a full plate.</span>
          </h2>
          <p className="mt-5 text-lg text-ink/60">
            Children in orphanages, anathashrams and shelters across India. Your surplus food is their next meal.
          </p>
        </div>
        <div className="mt-14 grid auto-rows-[160px] grid-cols-2 gap-4 md:auto-rows-[220px] md:grid-cols-4">
          {[
            { img: kidsSmiling, alt: "Children smiling together", cls: "col-span-2 row-span-2" },
            { img: kidsBench, alt: "Small children laughing on a bench", cls: "" },
            { img: kidsTogether, alt: "Children sitting together", cls: "" },
            { img: kidsSchool, alt: "Children in a classroom", cls: "" },
            { img: kidsGroup, alt: "A group of children sitting together", cls: "" },
          ].map((m) => (
            <div key={m.alt} className={`group relative overflow-hidden rounded-3xl shadow-lg shadow-black/10 ${m.cls}`}>
              <Image src={m.img} alt={m.alt} fill placeholder="blur" sizes="(min-width:768px) 50vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ A simple act */}
      <section className="container-page grid items-center gap-14 py-28 lg:grid-cols-2">
        <div className="relative">
          <div className="relative aspect-[5/4] overflow-hidden rounded-[2.5rem] shadow-2xl shadow-black/10">
            <Image src={kidsMeal} alt="Children sitting in a row, eating a meal together" fill placeholder="blur" sizes="(min-width:1024px) 45vw, 100vw" className="object-cover" />
          </div>
          <div className="absolute -right-3 -bottom-8 w-60 rounded-3xl bg-white p-5 shadow-xl ring-1 ring-black/5 md:-right-10">
            <div className="text-xs font-semibold tracking-widest text-leaf-600 uppercase">Today</div>
            <div className="mt-1 font-semibold">45 plates of veg pulao</div>
            <div className="text-sm text-ink/55">Wedding hall → Orphanage</div>
            <div className="mt-3 h-1.5 rounded-full bg-leaf-100"><div className="h-1.5 w-3/4 rounded-full bg-leaf-500" /></div>
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold tracking-[0.25em] text-saffron-600 uppercase">A simple act</p>
          <h2 className="h-display mt-4 text-4xl leading-[1.1] font-semibold text-ink md:text-5xl">
            The food is already cooked.
            <span className="block text-leaf-700">It just needs a way to reach them.</span>
          </h2>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink/65">
            FoodBridge is that way. Fair matching, live tracking and verified receivers mean every plate
            reaches the people who need it.
          </p>
        </div>
      </section>

      {/* ------------------------------------------------ How it works */}
      <section className="bg-gradient-to-b from-saffron-50 to-cream py-28">
        <div className="container-page">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-sm font-semibold tracking-[0.25em] text-saffron-600 uppercase">How it works</p>
            <h2 className="h-display mt-4 text-4xl font-semibold md:text-5xl">From kitchen to plate</h2>
          </div>
          <div className="mt-16 grid gap-10 md:grid-cols-3">
            {[
              { img: rice, alt: "A hand serving a bowl of rice", n: "1", title: "Share", text: "Donor posts a photo and the number of plates." },
              { img: bowl, alt: "Hands holding a bowl of halwa", n: "2", title: "Match", text: "We find who needs it most, fairly and nearby." },
              { img: kidsEating, alt: "A boy eating", n: "3", title: "Deliver", text: "Tracked live, confirmed with a handover code." },
            ].map((s) => (
              <div key={s.n} className="group text-center">
                <div className="relative mx-auto aspect-[4/3] w-full max-w-xs overflow-hidden rounded-t-full md:aspect-[3/4] rounded-b-[2rem] shadow-xl shadow-saffron-900/10">
                  <Image src={s.img} alt={s.alt} fill placeholder="blur" sizes="(min-width:768px) 30vw, 80vw" className="object-cover transition duration-700 group-hover:scale-105" />
                </div>
                <div className="relative z-10 mx-auto -mt-7 grid h-14 w-14 place-items-center rounded-full bg-saffron-500 text-xl font-bold text-white shadow-lg ring-4 ring-cream">
                  {s.n}
                </div>
                <h3 className="h-display mt-4 text-2xl font-semibold">{s.title}</h3>
                <p className="mx-auto mt-2 max-w-xs text-ink/60">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Donors / Receivers */}
      <section className="container-page grid gap-8 py-28 md:grid-cols-2">
        {[
          {
            img: rice, alt: "A hand serving rice", kicker: "For donors", title: "Have extra food?",
            text: "Hotels, restaurants, wedding & convention halls, caterers, canteens.",
            cta: "Donate food", href: "/signup?role=donor", btn: "btn-accent",
          },
          {
            img: kidsFriends, alt: "Two boys hugging and laughing", kicker: "For receivers", title: "Need food?",
            text: "Orphanages, ashrams, NGOs, old-age homes and shelters. Verified, free.",
            cta: "Request food", href: "/signup?role=receiver", btn: "btn-primary",
          },
        ].map((c) => (
          <div key={c.kicker} className="group overflow-hidden rounded-[2rem] bg-white shadow-xl shadow-black/5 ring-1 ring-black/5">
            <div className="relative h-72 overflow-hidden">
              <Image src={c.img} alt={c.alt} fill placeholder="blur" sizes="(min-width:768px) 50vw, 100vw" className="object-cover object-[center_30%] transition duration-700 group-hover:scale-105" />
            </div>
            <div className="p-8 md:p-10">
              <p className="text-sm font-semibold tracking-[0.25em] text-saffron-600 uppercase">{c.kicker}</p>
              <h3 className="h-display mt-2 text-3xl font-semibold md:text-4xl">{c.title}</h3>
              <p className="mt-3 text-ink/60">{c.text}</p>
              <Link href={c.href} className={`${c.btn} mt-7 !px-7 !py-3`}>{c.cta} →</Link>
            </div>
          </div>
        ))}
      </section>

      {/* ------------------------------------------------ Trust */}
      <section className="bg-white py-28">
        <div className="container-page grid items-center gap-14 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-[2.5rem] shadow-2xl shadow-black/10">
            <Image src={together} alt="Several hands held together in support" fill placeholder="blur" sizes="(min-width:1024px) 35vw, 90vw" className="object-cover" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-[0.25em] text-saffron-600 uppercase">Built on trust</p>
            <h2 className="h-display mt-4 text-4xl font-semibold md:text-5xl">Every plate accounted for</h2>
            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              {[
                ["🛡️", "Verified receivers", "Checked before they can ask for food."],
                ["📍", "Live location", "Captured at sign-up, shown on every delivery."],
                ["🔐", "Handover code", "Delivered only with the receiver's code."],
                ["⚖️", "Quantity check", "Shortfalls are flagged for review."],
              ].map(([icon, t, d]) => (
                <div key={t} className="rounded-2xl bg-cream p-5 ring-1 ring-saffron-100">
                  <div className="text-2xl">{icon}</div>
                  <div className="mt-3 font-semibold">{t}</div>
                  <div className="mt-1 text-sm text-ink/60">{d}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Quote + CTA */}
      <section className="relative isolate overflow-hidden">
        <Image src={spices} alt="" fill sizes="100vw" className="-z-10 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-saffron-600/95 via-saffron-600/85 to-leaf-900/80" />
        <div className="container-page py-28 text-center text-white">
          <p className="h-display text-5xl italic md:text-7xl">“Annadanam mahadanam”</p>
          <p className="mt-4 text-lg text-white/85">Giving food is the greatest gift.</p>
          <div className="mt-10 flex flex-wrap justify-center gap-3">
            <Link href="/signup?role=donor" className="btn bg-white !px-8 !py-4 text-base text-saffron-700 hover:bg-saffron-50">I have food to give</Link>
            <Link href="/signup?role=receiver" className="btn border border-white/50 !px-8 !py-4 text-base text-white hover:bg-white/10">We need food</Link>
          </div>
        </div>
      </section>
    </>
  );
}
