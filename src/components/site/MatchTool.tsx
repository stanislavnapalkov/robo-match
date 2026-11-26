import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Copy, Loader2, RotateCcw, Sparkles, BellRing, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import {
  type Answers, type Budget, type Floors, type Surface, type ToyChoice, type VerdictResult, type StoredAnswer,
  BUDGET_OPTIONS, FLOOR_OPTIONS, SURFACE_OPTIONS, TOY_OPTIONS,
  builtInRules, changesSince, getVerdict, labelFor, priceLine, priceOf, statusLabel,
} from "@/lib/verdict";
import { RobotCard } from "@/components/site/RobotCard";
import { ExplorerProgress } from "@/components/site/ExplorerProgress";
import { inputCls } from "@/components/site/Field";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { optionLabel, SERVICE_OPTIONS, BOOKING_STATUSES, fmtDate } from "@/lib/form-options";
import { isForgottenAnswer } from "@/lib/forgotten-answer";
import { getExplorerStage, localDay } from "@/lib/explorer-progress";

const STORE_KEY = "cm-answers-v1";
const FIRST_VERDICT_KEY = "cm-first-verdict-day-v1";
type Partial3 = { toys?: ToyChoice; floors?: Floors; surface?: Surface; budget?: Budget };

const VERDICT_STYLE: Record<string, string> = {
  buy: "bg-buy text-verdict-foreground",
  wait: "bg-wait text-verdict-foreground",
  avoid: "bg-avoid text-verdict-foreground",
};

function Choice<T extends string>({ value, current, label, onPick }: { value: T; current?: T; label: string; onPick: (v: T) => void }) {
  const on = value === current;
  return (
    <motion.button
      type="button"
      aria-pressed={on}
      whileTap={{ scale: 0.95 }}
      onClick={() => onPick(value)}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition ${
        on ? "border-primary bg-primary text-primary-foreground shadow-glow" : "border-border bg-surface hover:border-foreground/30"
      }`}
    >
      <AnimatePresence initial={false}>
        {on && (
          <motion.span initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }}>
            <Check className="size-4" />
          </motion.span>
        )}
      </AnimatePresence>
      {label}
    </motion.button>
  );
}

function Question({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-border pt-5 first:border-t-0 first:pt-0">
      <legend className="flex items-center gap-3 text-sm font-semibold">
        <motion.span
          animate={done ? { scale: [1, 1.18, 1] } : { scale: 1 }}
          className={`grid size-6 place-items-center rounded-full font-display text-xs ${done ? "bg-primary text-primary-foreground" : "text-primary"}`}
        >
          {done ? <Check className="size-3.5" aria-label="Completed" /> : `0${n}`}
        </motion.span>
        {title}
      </legend>
      <div className="mt-3 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

export function MatchTool() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const emailRef = useRef<HTMLInputElement>(null);
  const [a, setA] = useState<Partial3>({});
  const [revealed, setRevealed] = useState(false);
  const [email, setEmail] = useState("");
  const [trap, setTrap] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<null | { withEmail: boolean }>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [emailErr, setEmailErr] = useState<string | null>(null);
  const [forgetArmed, setForgetArmed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState("Choose what is on your floor to start.");
  const [firstVerdictDay, setFirstVerdictDay] = useState<string | null>(null);
  const restoredFromAccount = useRef(false);
  const [forgottenAt, setForgottenAt] = useState<string | null>(null);
  const [forgetLoaded, setForgetLoaded] = useState(false);
  const forgetKey = `cm-forgotten-answer-v1:${user?.id ?? "guest"}`;
  const today = localDay();

  useEffect(() => {
    restoredFromAccount.current = false;
    try { setForgottenAt(localStorage.getItem(forgetKey)); }
    catch { setForgottenAt(null); }
    setForgetLoaded(true);
  }, [forgetKey]);

  useEffect(() => {
    try { setFirstVerdictDay(localStorage.getItem(FIRST_VERDICT_KEY)); }
    catch { setFirstVerdictDay(null); }
  }, []);

  // Restore on this device
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        setA(JSON.parse(raw) as Partial3);
        setFeedback("Your choices from this device are restored.");
      }
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    if (user?.email && !email) setEmail(user.email);
  }, [user?.email]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (next: Partial3, message: string) => {
    setA(next);
    setRevealed(false);
    setSaved(null);
    setSaveError(null);
    setFeedback(message);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  };

  // Signed-in: last answer + last visit
  const latest = useQuery({
    queryKey: ["my-latest-answer", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("match_submissions")
        .select("toy_types, floors, floor_surface, budget, verdict, robot_picked, robot_name, robot_price_usd, robot_status, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as StoredAnswer | null;
    },
  });

  const visit = useQuery({
    queryKey: ["my-visit", user?.id],
    enabled: !!user,
    staleTime: Infinity,
    queryFn: async () => {
      const { data: profile } = await supabase.from("profiles").select("full_name, last_seen_at").eq("id", user!.id).maybeSingle();
      const since = profile?.last_seen_at ?? null;
      let bookingUpdates: { service: string; preferred_date: string; status: string }[] = [];
      if (since) {
        const { data } = await supabase
          .from("bookings")
          .select("service, preferred_date, status, updated_at")
          .eq("user_id", user!.id)
          .gt("updated_at", since)
          .neq("status", "pending");
        bookingUpdates = data ?? [];
      }
      await supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", user!.id);
      return { name: profile?.full_name ?? null, since, bookingUpdates };
    },
  });

  // Show the last answer + verdict right away for returning members
  const prev = forgetLoaded && latest.data && !isForgottenAnswer(latest.data.created_at, forgottenAt) ? latest.data : null;
  useEffect(() => {
    if (!prev || restoredFromAccount.current) return;
    restoredFromAccount.current = true;
    const l = prev;
    const next: Partial3 = { toys: l.toy_types as ToyChoice, floors: l.floors as Floors, surface: l.floor_surface as Surface, budget: l.budget as Budget };
    setA(next);
    setRevealed(true);
    setFeedback("Your last answers and verdict are ready.");
    try { localStorage.setItem(STORE_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    if (window.location.hash === "#match") {
      requestAnimationFrame(() => document.getElementById("match")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }, [prev]);

  const complete = !!(a.toys && a.floors && a.surface && a.budget);
  const result: VerdictResult | null = useMemo(() => (complete ? getVerdict(a as Answers) : null), [a, complete]);
  const changes = useMemo(() => (prev ? changesSince(prev) : []), [prev]);
  const choiceCount = Number(!!a.toys) + Number(!!a.floors) + Number(!!a.surface) + Number(!!a.budget);
  const explorerStage = getExplorerStage(firstVerdictDay, today, !!(revealed && result));

  useEffect(() => {
    if (!revealed || !result || firstVerdictDay) return;
    // Existing members get credit for the original answer date, not today's migration to this feature.
    const firstDay = prev ? localDay(new Date(prev.created_at)) : today;
    setFirstVerdictDay(firstDay);
    try { localStorage.setItem(FIRST_VERDICT_KEY, firstDay); } catch { /* ignore */ }
  }, [revealed, result, prev, firstVerdictDay, today]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!result || busy) return;
    const trimmed = email.trim();
    if (trimmed && !z.string().email().max(255).safeParse(trimmed).success) {
      setEmailErr("That email doesn't look right. Leave it empty if you'd rather not share it.");
      emailRef.current?.focus();
      return;
    }
    setEmailErr(null);
    if (trap) { setRevealed(true); return; } // bots
    setSaveError(null);
    setRevealed(true);
    setBusy(true);
    const pick = result.pick;
    try {
      const { error } = await supabase.from("match_submissions").insert({
        user_id: user?.id ?? null,
        email: trimmed || null,
        toy_types: a.toys!,
        floors: a.floors!,
        floor_surface: a.surface!,
        budget: a.budget!,
        verdict: result.verdict,
        robot_picked: pick?.slug ?? null,
        robot_name: pick?.name ?? null,
        robot_price_usd: pick ? priceOf(pick) : null,
        robot_status: pick ? statusLabel(pick) : null,
        data_checked_on: result.lastChecked,
        signed_up_at: trimmed ? new Date().toISOString() : null,
      });
      if (error) {
        setSaveError("Your verdict is ready below, but saving failed. Check your connection and tap “Try saving again”.");
        toast.error("Verdict ready, but not saved. You can retry without answering again.");
        return;
      }
      setSaved({ withEmail: !!trimmed });
      setFeedback("Saved. Your honest verdict is ready below.");
      if (user) qc.invalidateQueries({ queryKey: ["my-latest-answer", user.id] });
    } catch {
      setSaveError("Your verdict is ready below, but saving failed. Check your connection and tap “Try saving again”.");
      toast.error("Verdict ready, but not saved. You can retry without answering again.");
    } finally {
      setBusy(false);
    }
  }

  async function copyAnswer() {
    if (!result) return;
    const text = `Chore Match says: ${result.headline.toUpperCase()}. ${result.reason}${result.pick ? ` Best option: ${result.pick.name}, ${priceLine(result.pick)}, ships: ${result.pick.shipDate ?? "unknown"}.` : ""} (Data checked ${result.lastChecked})`;
    try {
      if (!navigator.clipboard) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Answer copied to your clipboard.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Couldn't copy automatically. Your browser may be blocking clipboard access; please try again.");
    }
  }

  function forget() {
    if (!forgetArmed) { setForgetArmed(true); setTimeout(() => setForgetArmed(false), 4000); return; }
    const cutoff = new Date().toISOString();
    setForgottenAt(cutoff);
    restoredFromAccount.current = false;
    try {
      localStorage.removeItem(STORE_KEY);
      localStorage.setItem(forgetKey, cutoff);
    } catch { /* ignore */ }
    setA({}); setRevealed(false); setSaved(null); setSaveError(null); setEmail(user?.email ?? ""); setForgetArmed(false);
    setFeedback("Answers forgotten. Choose what is on your floor to start again.");
    toast("Your answers on this device are forgotten.");
    backToTool();
  }

  // After forgetting, land the reader back on the tool heading.
  function backToTool() {
    const tool = document.getElementById("match");
    if (!tool) return;
    tool.focus({ preventScroll: true });
    requestAnimationFrame(() => tool.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const name = visit.data?.name?.split(" ")[0];

  return (
    <div className="grid gap-6">
      <ExplorerProgress stage={explorerStage} />

      {user && prev && (
        <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl border border-primary/30 bg-accent p-5 md:p-6" aria-live="polite">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent-foreground">
            <Sparkles className="size-3.5" /> Welcome back{name ? `, ${name}` : ""}
          </p>
          <p className="mt-2 text-sm">
            On {fmtDate(prev.created_at)} you told us: <b>{labelFor(TOY_OPTIONS, prev.toy_types)}</b> · {labelFor(FLOOR_OPTIONS, prev.floors)} ·{" "}
            {labelFor(SURFACE_OPTIONS, prev.floor_surface)} · {labelFor(BUDGET_OPTIONS, prev.budget)}. Our verdict was{" "}
            <span className={`rounded-md px-1.5 py-0.5 text-xs font-bold uppercase ${VERDICT_STYLE[prev.verdict]}`}>{prev.verdict}</span>
            {prev.robot_name ? ` with ${prev.robot_name} as the best option.` : "."}
          </p>
          <div className="mt-3 text-sm">
            <p className="font-semibold">What changed since then</p>
            {changes.length === 0 && (visit.data?.bookingUpdates.length ?? 0) === 0 ? (
              <p className="text-muted-foreground">Nothing has changed. Robot data last checked {builtInRules.lastChecked}.</p>
            ) : (
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {changes.map((c) => <li key={c}>{c}</li>)}
                {visit.data?.bookingUpdates.map((b, i) => (
                  <li key={i}>Your {optionLabel(SERVICE_OPTIONS, b.service).toLowerCase()} on {fmtDate(b.preferred_date)} is now {optionLabel(BOOKING_STATUSES, b.status)}.</li>
                ))}
              </ul>
            )}
          </div>
        </motion.section>
      )}

      <form onSubmit={submit} noValidate className="rounded-3xl border border-border bg-card p-5 shadow-card md:p-7">
        <div className="mb-6 rounded-2xl bg-surface p-4">
          <div className="flex items-center justify-between gap-3 text-xs font-semibold">
            <span>{complete ? "Ready for your verdict" : "Your answers"}</span>
            <span className="text-primary">{choiceCount} of 4 choices</span>
          </div>
          <progress
            aria-label="Answer completion"
            value={choiceCount}
            max={4}
            className="mt-3 h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-secondary [&::-webkit-progress-value]:bg-primary"
          />
          <p aria-live="polite" className="mt-2 text-xs text-muted-foreground">
            {complete && !revealed ? "All set — your honest verdict is one tap away." : feedback}
          </p>
        </div>

        <div className="space-y-5">
          <Question n={1} title="What's on the floor?" done={!!a.toys}>
            {TOY_OPTIONS.map((o) => <Choice key={o.value} value={o.value} current={a.toys} label={o.label} onPick={(v) => save({ ...a, toys: v }, `${o.label} selected.`)} />)}
          </Question>
          <Question n={2} title="Your home" done={!!a.floors && !!a.surface}>
            <div className="flex w-full flex-wrap gap-2">
              {FLOOR_OPTIONS.map((o) => <Choice key={o.value} value={o.value} current={a.floors} label={o.label} onPick={(v) => save({ ...a, floors: v }, `${o.label} selected.`)} />)}
            </div>
            <div className="flex w-full flex-wrap gap-2">
              {SURFACE_OPTIONS.map((o) => <Choice key={o.value} value={o.value} current={a.surface} label={o.label} onPick={(v) => save({ ...a, surface: v }, `${o.label} selected.`)} />)}
            </div>
          </Question>
          <Question n={3} title="Most you'd spend, all in" done={!!a.budget}>
            {BUDGET_OPTIONS.map((o) => <Choice key={o.value} value={o.value} current={a.budget} label={o.label} onPick={(v) => save({ ...a, budget: v }, `${o.label} selected.`)} />)}
          </Question>
        </div>

        {complete && (!revealed || busy || saveError) && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-6 border-t border-border pt-5">
            <label className="block">
              <span className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <BellRing className="size-3.5" /> Email me when this answer changes (optional)
              </span>
              <input
                ref={emailRef}
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setEmailErr(null); }}
                placeholder="you@example.com"
                maxLength={255}
                autoComplete="email"
                aria-invalid={!!emailErr}
                aria-describedby={emailErr ? "match-email-error" : undefined}
                className={inputCls}
              />
              {emailErr && <span id="match-email-error" role="alert" className="mt-1 block text-xs font-medium text-destructive">{emailErr}</span>}
            </label>
            <input tabIndex={-1} aria-hidden autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} name="company" className="hidden" />
            {saveError && <p role="alert" className="mt-3 rounded-xl bg-destructive/15 px-3 py-2 text-sm text-destructive">{saveError}</p>}
            <motion.button
              whileTap={{ scale: 0.97 }}
              disabled={busy}
              className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-glow disabled:opacity-60 sm:w-auto sm:px-8"
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {busy ? "Saving your answer…" : saveError ? "Try saving again" : "Show my honest verdict"}
            </motion.button>
          </motion.div>
        )}
        {!complete && (
          <p className="mt-6 text-xs text-muted-foreground">Nothing is pre-selected, so nothing nudges your answer. No sign-up needed.</p>
        )}
      </form>

      <AnimatePresence>
        {revealed && result && (
          <motion.section
            key={`${a.toys}-${a.floors}-${a.surface}-${a.budget}`}
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="rounded-3xl border border-border bg-card p-5 shadow-card md:p-7"
            aria-live="polite"
          >
            <div className="flex flex-wrap items-center gap-4">
              <span className={`font-display rounded-2xl px-5 py-3 text-3xl font-bold uppercase md:text-4xl ${VERDICT_STYLE[result.verdict]}`}>{result.headline}</span>
              <p className="max-w-xl text-sm text-muted-foreground">{result.reason}</p>
            </div>

            {result.pick && result.verdict !== "wait" && (
              <div className="mt-6">
                <RobotCard robot={result.pick} eyebrow={result.verdict === "buy" ? "Our pick" : "Cheapest family robot"} tone="highlight" />
              </div>
            )}

            {result.verdict === "wait" && (
              <div className="mt-6 grid gap-3 md:grid-cols-2">
                {result.availableNow ? (
                  <RobotCard robot={result.availableNow} eyebrow="Available now, not proven for toys" tone="highlight" />
                ) : (
                  <div className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">No family robot in your budget is shipping today.</div>
                )}
                {result.worthWaiting ? (
                  <RobotCard robot={result.worthWaiting} eyebrow="Worth waiting for" />
                ) : (
                  <div className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">Nothing coming soon looks clearly better yet. Check back next month.</div>
                )}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-border pt-5">
              <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={copyAnswer} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium hover:border-foreground/30">
                {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy my answer"}
              </motion.button>
              <motion.button whileTap={{ scale: 0.96 }} type="button" onClick={forget} className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium ${forgetArmed ? "border-destructive text-destructive" : "border-border hover:border-foreground/30"}`}>
                <RotateCcw className="size-4" /> {forgetArmed ? "Tap again to forget" : "Forget my answers"}
              </motion.button>
              <span className="ml-auto text-xs text-muted-foreground">Prices are estimates · data last checked {result.lastChecked}</span>
            </div>
            {!user && (
              <p className="mt-4 text-sm text-muted-foreground">
                <Link to="/signup" className="font-semibold text-primary hover:underline">Create a free account</Link> to see this answer on any device and get a "what changed" summary next time.
              </p>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <Dialog open={!!saved} onOpenChange={(open) => { if (!open) setSaved(null); }}>
        <DialogContent className="border-border bg-popover text-center sm:max-w-sm rounded-3xl">
          <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-accent text-primary">
            <CheckCircle2 className="size-7" />
          </div>
          <DialogHeader className="text-center sm:text-center">
            <DialogTitle className="text-xl font-semibold">Your answer is saved</DialogTitle>
            <DialogDescription>
              {saved?.withEmail
                ? "Your answer and email are stored. We'll only write when your verdict changes."
                : "Your verdict is stored. Come back any time to see what changed."}
            </DialogDescription>
          </DialogHeader>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => setSaved(null)}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-glow"
          >
            Done
          </motion.button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
