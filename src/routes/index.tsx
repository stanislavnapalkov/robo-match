import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowDown, ArrowRight, CalendarCheck, ShieldCheck, Timer, BadgeDollarSign, Wrench } from "lucide-react";
import DarkVeil from "@/components/DarkVeil";
import heroImg from "@/assets/hero-robot-hand.jpg";
import { MatchTool } from "@/components/site/MatchTool";
import { GiftCards } from "@/components/site/GiftCards";
import { useBooking } from "@/components/site/BookingDialog";
import { useAuth } from "@/hooks/use-auth";
import { builtInRules, familyRobots, getVerdict, priceLine } from "@/lib/verdict";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Chore Match — Can a robot pick up your kids' toys yet?" },
      { name: "description", content: "Three quick questions, one honest answer: Buy, Wait or Avoid. Real delivered prices and ship dates for home robots, checked by hand." },
      { property: "og:title", content: "Chore Match — Can a robot pick up your kids' toys yet?" },
      { property: "og:description", content: "Three quick questions, one honest answer: Buy, Wait or Avoid, with real delivered prices and ship dates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const family = familyRobots(builtInRules);
const firstLook = getVerdict({ toys: "blocks", floors: "one", surface: "hard", budget: "up_to_5k" });
const STATS = [
  { k: String(builtInRules.robots.length), v: "robots tracked" },
  { k: String(family.length), v: "sold to families" },
  { k: String(family.filter((r) => r.shipped).length), v: "shipping today" },
  { k: "0", v: "proven in real homes" },
];

function Home() {
  const booking = useBooking();
  const { user } = useAuth();

  return (
    <>
      {/* HERO */}
      <section className="relative -mt-16 overflow-hidden pt-16">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60">
          <DarkVeil hueShift={95} noiseIntensity={0} scanlineIntensity={0} speed={0.35} scanlineFrequency={0} warpAmount={0.2} resolutionScale={1} />
        </div>
        <div aria-hidden className="absolute inset-0 bg-hero" />
        <div aria-hidden className="absolute inset-0 grid-lines" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-10 md:px-8 md:pb-24 md:pt-16 lg:grid-cols-[1.1fr_1fr]">
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-primary" /> Data checked by hand · {builtInRules.lastChecked}
            </p>
            <h1 className="mt-5 text-[2.6rem] font-bold leading-[1.02] sm:text-6xl lg:text-7xl">
              Can a robot pick up the <span className="text-primary">toys</span> yet?
            </h1>
            <p className="mt-5 max-w-xl text-base text-muted-foreground md:text-lg">
              {user
                ? "Welcome back. Your last answer is waiting below, with anything that changed since you were here."
                : "Chore Match tells tired parents, in under a minute, whether any home robot can really tidy their kids' toys — Buy, Wait or Avoid — with the real delivered price and ship date. No hype, no affiliate links."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/" hash="match" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-glow sm:w-auto">
                {user ? "See my answer" : "Get my honest answer"} <ArrowDown className="size-4" />
              </Link>
              <button onClick={booking.open} className="inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-surface px-6 text-sm font-semibold backdrop-blur transition hover:border-primary hover:text-primary">
                <CalendarCheck className="size-4" /> Book a Visit
              </button>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
              className="mt-6 max-w-xl rounded-3xl border border-primary/30 bg-card/90 p-4 shadow-card backdrop-blur"
              aria-label="A real example answer"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">A real answer · no form needed</p>
                <span className="rounded-lg bg-wait px-2.5 py-1 font-display text-sm font-bold uppercase text-verdict-foreground">{firstLook.headline}</span>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Big blocks · one floor · hard floors · up to $5,000</p>
              {firstLook.availableNow ? (
                <p className="mt-2 text-sm leading-relaxed">
                  <b>{firstLook.availableNow.name}</b> ships now at <b>{priceLine(firstLook.availableNow)}</b>, but real-home toy pickup is not proven yet.
                </p>
              ) : (
                <p className="mt-2 text-sm leading-relaxed">{firstLook.reason}</p>
              )}
            </motion.div>
          </motion.div>
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, delay: 0.1 }} className="relative">
            <div className="absolute -inset-6 rounded-[2.5rem] bg-primary/10 blur-3xl" aria-hidden />
            <img
              src={heroImg}
              alt="A robot hand carefully picking up a toy block from the floor"
              width={1600}
              height={1200}
              className="relative aspect-[4/3] w-full rounded-[2rem] border border-border object-cover shadow-card"
            />
            <div className="glass absolute -bottom-5 left-5 right-5 flex items-center justify-between rounded-2xl border border-border px-4 py-3 text-xs sm:left-auto sm:w-64">
              <span className="text-muted-foreground">Toy pickup in a real home</span>
              <span className="rounded-full bg-wait px-2 py-0.5 font-bold uppercase text-verdict-foreground">Not yet</span>
            </div>
          </motion.div>
        </div>

        {/* stats marquee */}
        <div className="relative border-y border-border bg-background/60 backdrop-blur">
          <div className="mx-auto grid max-w-6xl grid-cols-2 md:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.v} className="border-border px-5 py-5 odd:border-r md:border-r md:last:border-r-0 md:px-8">
                <p className="font-display text-3xl font-bold">{s.k}</p>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">{s.v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHAT IT DOES */}
      <section className="mx-auto max-w-6xl px-5 py-20 md:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">What Chore Match does</p>
        <h2 className="mt-3 max-w-3xl text-3xl font-semibold leading-tight md:text-5xl">One straight answer before you spend $1,500 to $20,000.</h2>
        <div className="mt-12 grid gap-4 md:grid-cols-3">
          {[
            { icon: Timer, n: "01", t: "Three quick taps", d: "What's on the floor, your home, your budget. No sign-up, nothing pre-selected." },
            { icon: ShieldCheck, n: "02", t: "Honest verdict", d: "Buy only when a robot has picked up those toys in real homes. Company demos don't count." },
            { icon: BadgeDollarSign, n: "03", t: "Real price & date", d: "Delivered price estimates and ship dates, checked by hand — never a made-up total." },
          ].map((s, i) => (
            <motion.div
              key={s.n}
              initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
              className="group relative overflow-hidden rounded-3xl border border-border bg-surface p-6"
            >
              <span className="absolute -right-2 -top-6 font-display text-8xl font-bold text-outline transition group-hover:-translate-y-1">{s.n}</span>
              <s.icon className="size-6 text-primary" />
              <h3 className="mt-10 text-lg font-semibold">{s.t}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* TOOL */}
      <section id="match" aria-labelledby="match-title" tabIndex={-1} className="relative border-y border-border bg-hero focus:outline-none">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:px-8 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">The tool</p>
            <h2 id="match-title" className="mt-3 text-3xl font-semibold leading-tight md:text-4xl">Buy, Wait or Avoid?</h2>
            <p className="mt-4 text-muted-foreground">
              Answer three questions. We check every robot sold to families against your toys, stairs, floors and budget.
            </p>
            <ul className="mt-6 space-y-3 text-sm">
              <li className="flex gap-3"><span className="mt-1 size-2.5 shrink-0 rounded-full bg-buy" /><span><b>Buy</b> — shown picking up your toys in real homes, ships now, fits your budget.</span></li>
              <li className="flex gap-3"><span className="mt-1 size-2.5 shrink-0 rounded-full bg-wait" /><span><b>Wait</b> — something fits your budget, but nothing is proven yet.</span></li>
              <li className="flex gap-3"><span className="mt-1 size-2.5 shrink-0 rounded-full bg-avoid" /><span><b>Avoid</b> — nothing sold to families fits your budget.</span></li>
            </ul>
            <Link to="/robots" className="mt-6 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
              See every robot we track <ArrowRight className="size-4" />
            </Link>
          </div>
          <MatchTool />
        </div>
      </section>

      {/* PROGRAMMING HELP TEASER */}
      <section className="mx-auto max-w-6xl px-5 py-20 md:px-8">
        <div className="relative overflow-hidden rounded-[2rem] border border-border bg-card p-8 md:p-12">
          <div aria-hidden className="absolute inset-0 grid-lines" />
          <div className="relative grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-center">
            <div>
              <Wrench className="size-7 text-primary" />
              <h2 className="mt-4 text-2xl font-semibold md:text-4xl">Already own a robot? We'll help you teach it.</h2>
              <p className="mt-3 max-w-xl text-muted-foreground">Tell us what you want it to do — pick up blocks after bedtime, tidy the playroom — and we'll help with the programming, in plain language.</p>
            </div>
            <div className="flex flex-wrap gap-3 md:justify-end">
              <Link to="/book-visit" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">Book a visit <ArrowRight className="size-4" /></Link>
              
            </div>
          </div>
        </div>
      </section>

      {/* GIFT CARDS */}
      <section id="gift-cards" className="border-t border-border">
        <div className="mx-auto max-w-6xl px-5 py-20 md:px-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Buy a gift card</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-semibold leading-tight md:text-4xl">Give a tired parent an evening back.</h2>
          <div className="mt-10"><GiftCards /></div>
        </div>
      </section>
    </>
  );
}
