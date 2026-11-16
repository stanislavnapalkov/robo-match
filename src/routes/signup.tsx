import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useState } from "react";
import type { FormEvent } from "react";
import { z } from "zod";
import { Loader2, MailCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { AuthShell, GoogleIcon } from "@/components/site/AuthShell";
import { Field, inputCls } from "@/components/site/Field";

export const Route = createFileRoute("/signup")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/", hash: "match" });
  },
  head: () => ({
    meta: [
      { title: "Sign up | Chore Match" },
      { name: "description", content: "Create a free Chore Match account to keep your robot answers and see what changed on every visit." },
      { property: "og:title", content: "Sign up | Chore Match" },
      { property: "og:description", content: "Keep your robot answers and see what changed on every visit." },
    ],
  }),
  component: Signup,
});

const schema = z
  .object({
    name: z.string().trim().min(1, "Tell us your name").max(100),
    email: z.string().trim().email("Enter a valid email").max(255),
    password: z.string().min(8, "Use at least 8 characters").max(72),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match" });
type F = { name: string; email: string; password: string; confirm: string };

function Signup() {
  const [f, setF] = useState<F>({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof F, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const set = (k: keyof F) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const p = schema.safeParse(f);
    if (!p.success) {
      const errs: Partial<Record<keyof F, string>> = {};
      for (const i of p.error.issues) errs[i.path[0] as keyof F] ??= i.message;
      setErrors(errs);
      return;
    }
    setErrors({});
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: p.data.email,
      password: p.data.password,
      options: { emailRedirectTo: window.location.origin, data: { full_name: p.data.name } },
    });
    setBusy(false);
    if (error) { setError(error.message); return; }
    if (!data.session) setSentTo(p.data.email);
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) setError(r.error.message);
  }

  if (sentTo) {
    return (
      <AuthShell title="Check your email" subtitle="One more step.">
        <div className="text-center">
          <MailCheck className="mx-auto size-10 text-primary" />
          <p className="mt-4 text-sm">We sent a confirmation link to <b>{sentTo}</b>. Click it to finish creating your account, then sign in.</p>
          <Link to="/login" className="mt-6 inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-semibold">Go to sign in</Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Create your account" subtitle="Keep your answers on any device and see what changed each visit.">
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Field label="Name" error={errors.name}><input className={inputCls} value={f.name} onChange={set("name")} autoComplete="name" maxLength={100} /></Field>
        <Field label="Email" error={errors.email}><input className={inputCls} type="email" value={f.email} onChange={set("email")} autoComplete="email" maxLength={255} /></Field>
        <Field label="Password" error={errors.password}><input className={inputCls} type="password" value={f.password} onChange={set("password")} autoComplete="new-password" /></Field>
        <Field label="Confirm password" error={errors.confirm}><input className={inputCls} type="password" value={f.confirm} onChange={set("confirm")} autoComplete="new-password" /></Field>
        {error && <p role="alert" className="rounded-xl bg-destructive/15 px-3 py-2 text-sm text-destructive">{error}</p>}
        <button disabled={busy} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-glow disabled:opacity-60">
          {busy && <Loader2 className="size-4 animate-spin" />} Sign up
        </button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
      <button onClick={google} type="button" className="inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full border border-border bg-surface text-sm font-semibold">
        <GoogleIcon /> Continue with Google
      </button>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account? <Link to="/login" className="font-semibold text-primary hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  );
}
