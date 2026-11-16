import { createContext, useContext, useState } from "react";
import type { ReactNode, FormEvent } from "react";
import { z } from "zod";
import { CalendarCheck, CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field, inputCls } from "@/components/site/Field";
import { SERVICE_OPTIONS, TIME_SLOTS, fmtTime12, optionLabel } from "@/lib/form-options";
import { builtInRules } from "@/lib/verdict";

const BookingCtx = createContext<{ open: () => void }>({ open: () => {} });
export const useBooking = () => useContext(BookingCtx);

const schema = z.object({
  robot_model: z.string().trim().min(1, "Pick a robot"),
  owner_name: z.string().trim().min(1, "Tell us your name").max(100),
  email: z.string().trim().email("Enter a valid email").max(255),
  phone: z.string().trim().min(5, "Enter a phone number").max(30).regex(/^[0-9+()\-.\s]+$/, "Numbers, spaces and + ( ) - only"),
  service: z.enum(["home_demo", "setup", "toy_training", "maintenance", "repair"], { errorMap: () => ({ message: "Pick a service" }) }),
  preferred_date: z.string().min(1, "Pick a date").refine((d) => d >= new Date().toISOString().slice(0, 10), "Pick today or later"),
  preferred_time: z.string().min(1, "Pick a time"),
  notes: z.string().trim().max(1000).optional(),
});
type FormState = Record<keyof z.infer<typeof schema>, string>;

const ROBOT_CHOICES = [
  ...builtInRules.robots.filter((r) => r.soldToFamilies).map((r) => r.name),
  "Another robot",
  "Not sure yet",
];

const empty: FormState = { robot_model: "", owner_name: "", email: "", phone: "", service: "", preferred_date: "", preferred_time: "", notes: "" };

export function BookingProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <BookingCtx.Provider value={{ open: () => setOpen(true) }}>
      {children}
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto border-border bg-popover sm:max-w-lg rounded-3xl">
          {isOpen && <BookingForm onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </BookingCtx.Provider>
  );
}

export function BookingForm({ onDone, inline = false }: { onDone: () => void; inline?: boolean }) {
  const { user } = useAuth();
  const [f, setF] = useState<FormState>({ ...empty, email: user?.email ?? "" });
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<null | { id: string; date: string; time: string; service: string }>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const set = (k: keyof FormState) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFailure(null);
    const parsed = schema.safeParse(f);
    if (!parsed.success) {
      const errs: Partial<Record<keyof FormState, string>> = {};
      for (const i of parsed.error.issues) errs[i.path[0] as keyof FormState] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    setBusy(true);
    const id = crypto.randomUUID();
    const { error } = await supabase.from("bookings").insert({
      id,
      ...parsed.data,
      notes: parsed.data.notes || null,
      user_id: user?.id ?? null,
    });
    setBusy(false);
    if (error) {
      setFailure("We couldn't save your booking. Please try again.");
      return;
    }
    setDone({ id, date: parsed.data.preferred_date, time: parsed.data.preferred_time, service: parsed.data.service });
  }

  if (done) {
    return (
      <div className="py-6 text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-accent text-primary">
          <CheckCircle2 className="size-7" />
        </div>
        <h2 className="mt-5 text-2xl font-semibold">Visit requested</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {optionLabel(SERVICE_OPTIONS, done.service)} on{" "}
          {new Date(`${done.date}T00:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} at {fmtTime12(done.time)}.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">Status: Pending · Reference {done.id.slice(0, 8).toUpperCase()}</p>
        <button onClick={onDone} className="mt-6 inline-flex min-h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground">
          Done
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {!inline && (
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl font-semibold">
            <CalendarCheck className="size-5 text-primary" /> Book a visit
          </DialogTitle>
          <DialogDescription>We'll come to your home to show, set up or service a robot. You'll stay on this page. One clear price, quoted before we come. Visits from $250. We serve Los Angeles and 25 miles around.</DialogDescription>
        </DialogHeader>
      )}

      <Field label="Robot model" error={errors.robot_model}>
        <Select value={f.robot_model} onValueChange={set("robot_model")}>
          <SelectTrigger className={inputCls}><SelectValue placeholder="Choose a robot" /></SelectTrigger>
          <SelectContent>{ROBOT_CHOICES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Owner name" error={errors.owner_name}>
          <input className={inputCls} value={f.owner_name} onChange={(e) => set("owner_name")(e.target.value)} autoComplete="name" maxLength={100} />
        </Field>
        <Field label="Phone number" error={errors.phone}>
          <input className={inputCls} value={f.phone} onChange={(e) => set("phone")(e.target.value)} type="tel" autoComplete="tel" maxLength={30} />
        </Field>
      </div>
      <Field label="Email" error={errors.email}>
        <input className={inputCls} value={f.email} onChange={(e) => set("email")(e.target.value)} type="email" autoComplete="email" maxLength={255} />
      </Field>
      <Field label="Service" error={errors.service}>
        <Select value={f.service} onValueChange={set("service")}>
          <SelectTrigger className={inputCls}><SelectValue placeholder="What do you need?" /></SelectTrigger>
          <SelectContent>{SERVICE_OPTIONS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Preferred date" error={errors.preferred_date}>
          <input className={inputCls} type="date" value={f.preferred_date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => set("preferred_date")(e.target.value)} />
        </Field>
        <Field label="Preferred time" error={errors.preferred_time}>
          <Select value={f.preferred_time} onValueChange={set("preferred_time")}>
            <SelectTrigger className={inputCls}><SelectValue placeholder="Pick a time" /></SelectTrigger>
            <SelectContent>{TIME_SLOTS.map((t) => <SelectItem key={t} value={t}>{fmtTime12(t)}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Notes (optional)" error={errors.notes}>
        <textarea className={`${inputCls} min-h-20 py-3`} value={f.notes} onChange={(e) => set("notes")(e.target.value)} maxLength={1000} placeholder="Stairs, pets, best way to reach you…" />
      </Field>
      {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
      <button disabled={busy} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-glow disabled:opacity-60">
        {busy && <Loader2 className="size-4 animate-spin" />} {busy ? "Booking…" : "Request visit"}
      </button>
    </form>
  );
}
