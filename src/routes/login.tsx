import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { AuthShell, GoogleIcon } from "@/components/site/AuthShell";
import { Field, inputCls } from "@/components/site/Field";

type LoginSearch = { redirect?: "/admin" | "/account" };

export const Route = createFileRoute("/login")({
  validateSearch: (s: Record<string, unknown>): LoginSearch => ({
    redirect: s.redirect === "/admin" || s.redirect === "/account" ? s.redirect : undefined,
  }),
  ssr: false,
  beforeLoad: async ({ search }) => {
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      if (search.redirect) throw redirect({ to: search.redirect });
      throw redirect({ to: "/", hash: "match" });
    }
  },
  head: () => ({
    meta: [
      { title: "Sign in | Chore Match" },
      { name: "description", content: "Sign in to Chore Match to see your last robot answer and what changed since your last visit." },
      { property: "og:title", content: "Sign in | Chore Match" },
      { property: "og:description", content: "See your last answer and what changed since your last visit." },
    ],
  }),
  component: Login,
});

function Login() {
  const nav = useNavigate();
  const search = Route.useSearch();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) { setError("Enter your email and password."); return; }
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setError(error.message === "Invalid login credentials" ? "That email and password don't match. Try again or reset your password." : error.message);
      return;
    }
    if (search.redirect) nav({ to: search.redirect, replace: true });
    else nav({ to: "/", hash: "match", replace: true });
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (r.error) setError(r.error.message);
  }

  return (
    <AuthShell
      title={search.redirect === "/admin" ? "Admin login" : "Welcome back"}
      subtitle={search.redirect === "/admin" ? "Sign in with an admin account to review bookings and submissions." : "Sign in to see your last answer and what changed."}
    >
      <form onSubmit={submit} noValidate className="grid gap-4">
        <Field label="Email"><input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
        <Field label="Password"><input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
        <Link to="/forgot-password" className="-mt-2 justify-self-end text-xs text-muted-foreground hover:text-primary">Forgot password?</Link>
        {error && <p role="alert" className="rounded-xl bg-destructive/15 px-3 py-2 text-sm text-destructive">{error}</p>}
        <button disabled={busy} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-glow disabled:opacity-60">
          {busy && <Loader2 className="size-4 animate-spin" />} Sign in
        </button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" /></div>
      <button onClick={google} type="button" className="inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full border border-border bg-surface text-sm font-semibold">
        <GoogleIcon /> Continue with Google
      </button>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        New here? <Link to="/signup" className="font-semibold text-primary hover:underline">Sign up</Link>
      </p>
    </AuthShell>
  );
}
