import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { CheckCircle2, Loader2, Code2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Field, inputCls } from "@/components/site/Field";
import { GOAL_OPTIONS, EXPERIENCE_OPTIONS } from "@/lib/form-options";
import { builtInRules } from "@/lib/verdict";

export const Route = createFileRoute("/programming-help")({
  head: () => ({
    meta: [
      { title: "Robot programming help for parents | Chore Match" },
      { name: "description", content: "Own a home robot? Tell us what you want it to do — like picking up toys after bedtime — and get plain-language programming help." },
      { property: "og:title", content: "Robot programming help | Chore Match" },
      { property: "og:description", content: "Plain-language help teaching your home robot to pick up toys." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HelpPage,
});

const ROBOTS = [...builtInRules.robots.filter((r) => r.soldToFamilies).map((r) => r.name), "Another robot"];
const schema = z.object({
  name: z.string().trim().min(1, "Tell us your name").max(100),
  email: z.string().trim().email("Enter a valid email").max(255),
  robot_model: z.string().min(1, "Pick your robot"),
  goal: z.enum(["toy_pickup", "tidy_zone", "schedule", "first_setup", "other"], { errorMap: () => ({ message: "Pick a goal" }) }),
  experience: z.enum(["none", "some", "developer"], { errorMap: () => ({ message: "Pick one" }) }),
  details: z.string().trim().min(10, "A sentence or two helps us help you").max(2000),
});
type F = Record<keyof z.infer<typeof schema>, string>;

function HelpPage() {
  const { user } = useAuth();
  const [f, setF] = useState<F>({ name: "", email: user?.email ?? "", robot_model: "", goal: "", experience: "", details: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof F, string>>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const set = (k: keyof F) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFailure(null);
    const p = schema.safeParse(f);
    if (!p.success) {
      const errs: Partial<Record<keyof F, string>> = {};
      for (const i of p.error.issues) errs[i.path[0] as keyof F] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    setBusy(true);
    const { error } = await supabase.from("programming_requests").insert({ ...p.data, user_id: user?.id ?? null });
    setBusy(false);
    if (error) { setFailure("We couldn't send your request. Please try again."); return; }
    setDone(true);
  }

  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:px-8 lg:grid-cols-[0.9fr_1.1fr]">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Programming help</p>
        <h1 className="mt-3 text-3xl font-semibold md:text-5xl">Teach your robot one chore.</h1>
        <p className="mt-4 text-muted-foreground">
          Most home robots today are sold as robots you train yourself. Tell us what you want yours to do and how comfortable you are with tech. We'll reply with steps in plain language — no jargon.
        </p>
        <div className="mt-8 rounded-2xl border border-border bg-surface p-5 text-sm">
          <Code2 className="size-5 text-primary" />
          <p className="mt-3 font-semibold">Good requests look like</p>
          <p className="mt-1 text-muted-foreground">"Nori A3. I want it to put the big blocks in the blue bin after 8 pm. Our playroom has a rug."</p>
        </div>
      </div>

      {done ? (
        <div className="rounded-3xl border border-border bg-card p-8 text-center shadow-card">
          <CheckCircle2 className="mx-auto size-10 text-primary" />
          <h2 className="mt-4 text-2xl font-semibold">Request received</h2>
          <p className="mt-2 text-sm text-muted-foreground">Thanks! Your request is saved and our team can see it now.</p>
          <button onClick={() => { setDone(false); setF((p) => ({ ...p, details: "" })); }} className="mt-6 inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-semibold">Send another</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="grid gap-4 rounded-3xl border border-border bg-card p-5 shadow-card md:p-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" error={errors.name}><input className={inputCls} value={f.name} onChange={set("name")} maxLength={100} autoComplete="name" /></Field>
            <Field label="Email" error={errors.email}><input className={inputCls} type="email" value={f.email} onChange={set("email")} maxLength={255} autoComplete="email" /></Field>
          </div>
          <Field label="Your robot" error={errors.robot_model}>
            <select className={inputCls} value={f.robot_model} onChange={set("robot_model")}>
              <option value="">Choose…</option>{ROBOTS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
          <Field label="What should it do?" error={errors.goal}>
            <select className={inputCls} value={f.goal} onChange={set("goal")}>
              <option value="">Choose…</option>{GOAL_OPTIONS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </select>
          </Field>
          <Field label="Your experience" error={errors.experience}>
            <select className={inputCls} value={f.experience} onChange={set("experience")}>
              <option value="">Choose…</option>{EXPERIENCE_OPTIONS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
            </select>
          </Field>
          <Field label="Details" error={errors.details}>
            <textarea className={`${inputCls} min-h-32 py-3`} value={f.details} onChange={set("details")} maxLength={2000} placeholder="Which toys, which room, when it should run…" />
          </Field>
          {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
          <button disabled={busy} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-glow disabled:opacity-60">
            {busy && <Loader2 className="size-4 animate-spin" />} Send request
          </button>
        </form>
      )}
    </div>
  );
}
