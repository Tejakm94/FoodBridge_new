import Image, { type StaticImageData } from "next/image";

/** Photo banner used at the top of the dashboards. */
export function PageHero({
  image,
  kicker,
  title,
  subtitle,
  tone = "leaf",
  children,
}: {
  image: StaticImageData;
  kicker: string;
  title: string;
  subtitle?: string;
  tone?: "leaf" | "saffron";
  children?: React.ReactNode;
}) {
  const overlay =
    tone === "saffron"
      ? "from-saffron-700/95 via-saffron-600/85 to-saffron-600/30"
      : "from-leaf-900/95 via-leaf-900/85 to-leaf-900/30";
  return (
    <section className="relative isolate overflow-hidden">
      <Image src={image} alt="" fill placeholder="blur" sizes="100vw" className="-z-10 object-cover" />
      <div className={`absolute inset-0 -z-10 bg-gradient-to-r ${overlay}`} />
      <div className="container-page flex flex-wrap items-end justify-between gap-6 py-12 text-white md:py-16">
        <div>
          <p className="text-sm font-semibold tracking-widest text-white/75 uppercase">{kicker}</p>
          <h1 className="h-display mt-2 text-4xl font-semibold md:text-5xl">{title}</h1>
          {subtitle && <p className="mt-2 max-w-xl text-white/80">{subtitle}</p>}
        </div>
        {children && <div className="flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}
