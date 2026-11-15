import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { Gift, Loader2, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Field, inputCls } from "@/components/site/Field";
import { GIFT_AMOUNTS } from "@/lib/form-options";

const schema = z.object({
  buyer_name: z.string().trim().min(1, "Tell us your name").max(100),
  buyer_email: z.string().trim().email("Enter a valid email").max(255),
  recipient_name: z.string().trim().max(100).optional(),
  recipient_email: z.union([z.literal(""), z.string().trim().email("Enter a valid email").max(255)]).optional(),
  message: z.string().trim().max(500).optional(),
});
type F = { buyer_name: string; buyer_email: string; recipient_name: string; recipient_email: string; message: string };

export function GiftCards() {
  const { user } = useAuth();
  const [amount, setAmount] = useState<(typeof GIFT_AMOUNTS)[number]>(50);
  const [f, setF] = useState<F>({ buyer_name: "", buyer_email: user?.email ?? "", recipient_name: "", recipient_email: "", message: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof F, string>>>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<null | { amount: number; email: string }>(null);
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
    const { error } = await supabase.from("gift_card_orders").insert({
      amount_usd: amount,
      buyer_name: p.data.buyer_name,
      buyer_email: p.data.buyer_email,
      recipient_name: p.data.recipient_name || null,
      recipient_email: p.data.recipient_email || null,
      message: p.data.message || null,
      user_id: user?.id ?? null,
    });
    setBusy(false);
    if (error) { setFailure("We couldn't save your order. Please try again."); return; }
    setDone({ amount, email: p.data.buyer_email });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-start">
      <div>
        <div className="grid grid-cols-3 gap-3">
          {GIFT_AMOUNTS.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={amount === v}
              onClick={() => setAmount(v)}
              className={`relative aspect-[3/4] overflow-hidden rounded-2xl border p-4 text-left transition ${
                amount === v ? "border-primary bg-accent shadow-glow" : "border-border bg-surface hover:border-foreground/30"
              }`}
            >
              <Gift className="size-5 text-primary" />
              <span className="absolute bottom-4 left-4 font-display text-2xl font-bold md:text-3xl">${v}</span>
              <span className="absolute -right-6 -top-6 size-20 rounded-full bg-primary/10 blur-xl" />
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Use it toward a home visit, setup or a toy-pickup training session. Each card gets its own unique code.
        </p>
      </div>

      {done ? (
        <div className="rounded-3xl border border-border bg-card p-6 text-center shadow-card">
          <CheckCircle2 className="mx-auto size-10 text-primary" />
          <h3 className="mt-4 text-xl font-semibold">Your ${done.amount} gift card is reserved</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Online card payment isn't switched on yet, so your order is saved as "awaiting payment" under {done.email}. Your unique code is released once it's paid.
          </p>
          <button onClick={() => setDone(null)} className="mt-5 inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-semibold">Order another</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="grid gap-4 rounded-3xl border border-border bg-card p-5 shadow-card md:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Your name" error={errors.buyer_name}><input className={inputCls} value={f.buyer_name} onChange={set("buyer_name")} maxLength={100} autoComplete="name" /></Field>
            <Field label="Your email" error={errors.buyer_email}><input className={inputCls} type="email" value={f.buyer_email} onChange={set("buyer_email")} maxLength={255} autoComplete="email" /></Field>
            <Field label="Recipient name (optional)" error={errors.recipient_name}><input className={inputCls} value={f.recipient_name} onChange={set("recipient_name")} maxLength={100} /></Field>
            <Field label="Recipient email (optional)" error={errors.recipient_email}><input className={inputCls} type="email" value={f.recipient_email} onChange={set("recipient_email")} maxLength={255} /></Field>
          </div>
          <Field label="Message (optional)" error={errors.message}><textarea className={`${inputCls} min-h-20 py-3`} value={f.message} onChange={set("message")} maxLength={500} /></Field>
          {failure && <p role="alert" className="text-sm text-destructive">{failure}</p>}
          <button disabled={busy} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-glow disabled:opacity-60">
            {busy && <Loader2 className="size-4 animate-spin" />} Buy ${amount} gift card
          </button>
          <p className="text-xs text-muted-foreground">Card payment is coming soon. For now we save your order and hold your code until it's paid.</p>
        </form>
      )}
    </div>
  );
}
