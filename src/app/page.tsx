import Image from "next/image";
import Link from "next/link";
import { queryOne } from "@/lib/db";
import { fmtNum } from "@/lib/format";
import hero from "../../public/images/hero.jpg";
import kitchen from "../../public/images/kitchen.jpg";
import children from "../../public/images/children.jpg";
import serving from "../../public/images/serving.jpg";
import plate from "../../public/images/plate.jpg";
import volunteers from "../../public/images/volunteers.jpg";

async function getImpact() {
  try {
    return await queryOne<{ meals: number; receivers: number; donors: number; cities: number }>(
      `SELECT
         COALESCE((SELECT SUM(COALESCE(received_servings, servings)) FROM deliveries
                   WHERE status IN ('handed_over','confirmed')), 0)::int AS meals,
         (SELECT COUNT(*) FROM users WHERE role = 'receiver' AND status = 'approved')::int AS receivers,
         (SELECT COUNT(*) FROM users WHERE role = 'donor' AND status = 'approved')::int AS donors,
         (SELECT COUNT(DISTINCT city) FROM users WHERE role IN ('donor','receiver') AND status = 'approved')::int AS cities`,
    );
  } catch {
    return null;
  }
}

export default async function Home() {
  const impact = await getImpact();

  return (
    <>
      {/* ------------------------------------------------ Hero */}
      <section className="relative isolate overflow-hidden bg-leaf-900">
        <Image
          src={hero}
          alt="A traditional thali with rice and many small dishes"
          fill
          priority
          placeholder="blur"
          sizes="100vw"
          className="-z-10 object-cover opacity-90"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-leaf-900 via-leaf-900/85 to-leaf-900/20" />
        <div className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-leaf-900/70 to-transparent" />

        <div className="container-page grid min-h-[78vh] items-center gap-12 py-20 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="text-white">
            <span className="badge border border-white/20 bg-white/10 px-3 py-1 text-white backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-saffron-400" /> Serving ashrams, orphanages &amp; NGOs across Karnataka
            </span>
            <h1 className="h-display mt-6 text-5xl leading-[1.02] font-semibold md:text-7xl">
              Good food should
              <br />
              feed people,
              <span className="block italic text-saffron-400">not bins.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">
              Hotels, wedding halls and caterers post surplus food in a minute. FoodBridge sends it to the
              ashram or NGO that needs it most, and tracks every plate until it&apos;s received.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/signup?role=donor" className="btn-accent !px-7 !py-3.5 text-base shadow-lg shadow-saffron-600/30">
                Donate surplus food →
              </Link>
              <Link href="/signup?role=receiver" className="btn !px-7 !py-3.5 text-base border border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20">
                We need food
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/70">
              <span>✓ Verified receivers only</span>
              <span>✓ Live location tracking</span>
              <span>✓ Free for everyone</span>
            </div>
          </div>

          {/* Live delivery card */}
          <div className="hidden justify-end lg:flex">
            <div className="w-80 rounded-3xl border border-white/20 bg-white/90 p-5 shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between">
                <span className="badge bg-leaf-100 text-leaf-700">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-leaf-500" /> Live delivery
                </span>
                <span className="text-xs text-ink/50">just now</span>
              </div>
              <div className="relative mt-4 h-32 overflow-hidden rounded-2xl">
                <Image src={plate} alt="" fill sizes="320px" className="object-cover" />
              </div>
              <div className="mt-4 font-semibold">Veg pulao &amp; dal · 45 plates</div>
              <div className="text-sm text-ink/60">Wedding hall, Jayanagar → Ashram, 2.1 km</div>
              <ol className="mt-4 grid grid-cols-4 gap-1.5">
                {["Accepted", "On the way", "Handed over", "Confirmed"].map((s, i) => (
                  <li key={s}>
                    <div className={`h-1.5 rounded-full ${i < 2 ? "bg-leaf-500" : "bg-black/10"}`} />
                    <div className={`mt-1.5 text-[10px] leading-tight ${i < 2 ? "font-semibold text-leaf-700" : "text-ink/40"}`}>{s}</div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Impact strip */}
      <section className="container-page relative z-10 -mt-12">
        <div className="grid grid-cols-2 overflow-hidden rounded-3xl bg-white shadow-xl shadow-black/5 ring-1 ring-black/5 md:grid-cols-4">
          {[
            ["Meals delivered", impact?.meals ?? 0, "text-leaf-700"],
            ["Verified receivers", impact?.receivers ?? 0, "text-saffron-600"],
            ["Food donors", impact?.donors ?? 0, "text-leaf-700"],
            ["Cities in Karnataka", impact?.cities ?? 0, "text-saffron-600"],
          ].map(([label, value, tone], i) => (
            <div key={label as string} className={`p-6 text-center md:p-8 ${i % 2 ? "" : "bg-cream/40"}`}>
              <div className={`h-display text-4xl font-semibold md:text-5xl ${tone}`}>{fmtNum(value as number)}</div>
              <div className="mt-1 text-sm text-ink/60">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ Why */}
      <section className="container-page grid items-center gap-12 py-24 lg:grid-cols-2">
        <div className="relative">
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] shadow-xl">
            <Image src={serving} alt="Volunteers serving a hot meal from large vessels to a crowd" fill placeholder="blur" sizes="(min-width:1024px) 40vw, 100vw" className="object-cover" />
          </div>
          <div className="absolute -right-4 -bottom-6 rounded-2xl bg-saffron-500 px-6 py-5 text-white shadow-xl md:-right-8">
            <div className="h-display text-3xl font-semibold">Within hours</div>
            <div className="text-sm text-white/85">from kitchen to plate</div>
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold tracking-widest text-saffron-600 uppercase">Why FoodBridge</p>
          <h2 className="h-display mt-3 text-4xl leading-tight font-semibold text-leaf-900 md:text-5xl">
            The food exists.<br />The bridge didn&apos;t.
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-ink/70">
            After every wedding, conference and buffet, good food is left over, cooked hours ago and still
            fresh. A few kilometres away, an ashram is cooking for a hundred people on a tight budget.
          </p>
          <p className="mt-4 text-lg leading-relaxed text-ink/70">
            FoodBridge connects the two in minutes, decides fairly who should get it, and makes sure every
            plate actually arrives.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {[
              ["Fair by design", "Receivers who already got food today move down the list, so help is spread out."],
              ["Any quantity", "45 plates can go towards a request for 100. Other donors fill the rest."],
            ].map(([t, d]) => (
              <div key={t} className="rounded-2xl border border-leaf-100 bg-leaf-50/60 p-5">
                <div className="font-semibold text-leaf-800">{t}</div>
                <div className="mt-1 text-sm text-ink/65">{d}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ How it works */}
      <section className="bg-white py-24">
        <div className="container-page">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold tracking-widest text-saffron-600 uppercase">How it works</p>
            <h2 className="h-display mt-3 text-4xl font-semibold text-leaf-900 md:text-5xl">Kitchen to plate in three steps</h2>
          </div>
          <div className="mt-14 grid gap-8 md:grid-cols-3">
            {[
              { n: "01", img: kitchen, alt: "Cooks serving food at a busy kitchen", title: "Donor posts the food", text: "A photo, the number of plates, and how long it stays fresh. It takes less than a minute." },
              { n: "02", img: plate, alt: "A hand holding a plate of rice and curry", title: "We find the right receiver", text: "Ranked by need, fairness, distance and urgency. The donor picks one or splits the food across several." },
              { n: "03", img: volunteers, alt: "Volunteers packing meals into bags", title: "Tracked until it's received", text: "Live status on a map, a secret handover code, and the receiver confirms the quantity." },
            ].map((s) => (
              <article key={s.n} className="group overflow-hidden rounded-3xl bg-cream ring-1 ring-black/5">
                <div className="relative aspect-[4/3] overflow-hidden">
                  <Image src={s.img} alt={s.alt} fill placeholder="blur" sizes="(min-width:768px) 33vw, 100vw" className="object-cover transition duration-700 group-hover:scale-105" />
                  <span className="h-display absolute top-4 left-4 rounded-full bg-white/90 px-3 py-1 text-sm font-semibold text-leaf-800 backdrop-blur">{s.n}</span>
                </div>
                <div className="p-7">
                  <h3 className="text-xl font-semibold text-leaf-900">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink/65">{s.text}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Two audiences */}
      <section className="container-page grid gap-6 py-24 lg:grid-cols-2">
        <AudienceCard
          img={kitchen}
          alt="Cooks serving food at a busy kitchen"
          tone="from-saffron-600/95 via-saffron-600/80"
          kicker="For donors"
          title="Hotels, halls & caterers"
          points={["Post surplus food with a photo in seconds", "See who needs it, and how much", "Split one donation across several receivers", "Every handover tracked and logged"]}
          cta="Register as donor"
          href="/signup?role=donor"
        />
        <AudienceCard
          img={children}
          alt="A group of children sitting together, smiling"
          tone="from-leaf-900/95 via-leaf-900/80"
          kicker="For receivers"
          title="Ashrams, orphanages & NGOs"
          points={["Ask for exactly the plates you need", "Several donors can fill one request", "Follow each delivery on the map", "Verified organisations only"]}
          cta="Register as receiver"
          href="/signup?role=receiver"
        />
      </section>

      {/* ------------------------------------------------ Trust */}
      <section className="bg-leaf-900 py-24 text-white">
        <div className="container-page">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold tracking-widest text-saffron-400 uppercase">Built for trust</p>
            <h2 className="h-display mt-3 text-4xl font-semibold md:text-5xl">Every plate accounted for</h2>
            <p className="mt-4 text-lg text-white/70">
              Food is precious. These safeguards stop it from being lost, wasted or misused on the way.
            </p>
          </div>
          <div className="mt-14 grid gap-px overflow-hidden rounded-3xl bg-white/10 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["🛡️", "Verified receivers", "Every NGO and ashram is checked by FoodBridge before it can ask for food."],
              ["📍", "Live location", "Locations are captured live at sign-up, and every delivery is shown on a map."],
              ["🔐", "Secret handover code", "Food is marked delivered only when the receiver gives the donor their 4-digit code."],
              ["⚖️", "Quantity check", "Receivers confirm what actually arrived. Any shortfall is flagged for review."],
              ["⏱️", "Freshness timer", "Every donation has a best-before time and is hidden once it passes."],
              ["🤝", "Fair matching", "Need, distance and who was already served today decide the order, not who asks first."],
            ].map(([icon, t, d]) => (
              <div key={t} className="bg-leaf-900 p-8">
                <div className="text-3xl">{icon}</div>
                <div className="mt-4 text-lg font-semibold">{t}</div>
                <div className="mt-1.5 text-sm leading-relaxed text-white/65">{d}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------ Closing CTA */}
      <section className="container-page py-24">
        <div className="relative isolate overflow-hidden rounded-[2.5rem] px-8 py-20 text-center md:px-16">
          <Image src={serving} alt="" fill sizes="100vw" className="-z-10 object-cover" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-saffron-600/95 to-leaf-900/90" />
          <h2 className="h-display mx-auto max-w-3xl text-4xl font-semibold text-white md:text-6xl">
            Tonight&apos;s leftovers can be someone&apos;s dinner.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-white/85">
            Join FoodBridge in two minutes, as a donor or as a receiver.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/signup?role=donor" className="btn !px-8 !py-3.5 text-base bg-white text-saffron-600 hover:bg-saffron-50">I have food to give</Link>
            <Link href="/signup?role=receiver" className="btn !px-8 !py-3.5 text-base border border-white/40 text-white hover:bg-white/10">We need food</Link>
          </div>
        </div>
      </section>
    </>
  );
}

function AudienceCard({
  img, alt, tone, kicker, title, points, cta, href,
}: {
  img: typeof kitchen; alt: string; tone: string; kicker: string; title: string; points: string[]; cta: string; href: string;
}) {
  return (
    <div className="relative isolate flex min-h-[30rem] flex-col justify-end overflow-hidden rounded-[2rem] p-8 text-white md:p-10">
      <Image src={img} alt={alt} fill placeholder="blur" sizes="(min-width:1024px) 50vw, 100vw" className="-z-10 object-cover" />
      <div className={`absolute inset-0 -z-10 bg-gradient-to-t ${tone} to-transparent`} />
      <p className="text-sm font-semibold tracking-widest text-white/80 uppercase">{kicker}</p>
      <h3 className="h-display mt-2 text-4xl font-semibold">{title}</h3>
      <ul className="mt-5 space-y-2 text-white/90">
        {points.map((p) => (
          <li key={p} className="flex gap-2"><span className="text-white">✓</span>{p}</li>
        ))}
      </ul>
      <Link href={href} className="btn mt-7 self-start bg-white !px-6 !py-3 text-ink hover:bg-cream">{cta} →</Link>
    </div>
  );
}
