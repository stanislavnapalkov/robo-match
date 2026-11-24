import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { BUDGET_OPTIONS, FLOOR_OPTIONS, SURFACE_OPTIONS, TOY_OPTIONS, labelFor } from "@/lib/verdict";
import { BOOKING_STATUSES, GIFT_STATUSES, GOAL_OPTIONS, HELP_STATUSES, SERVICE_OPTIONS, fmtDate, optionLabel } from "@/lib/form-options";
import { VerdictBadge, StatusPill } from "@/components/site/VerdictBadge";
import { inputCls } from "@/components/site/Field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Tab = "everyone" | "mine";

export const Route = createFileRoute("/answers")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab } => ({ tab: s.tab === "mine" ? "mine" : undefined }),
  head: () => ({
    meta: [
      { title: "What other parents were told | Chore Match answers" },
      { name: "description", content: "Browse anonymous Buy, Wait and Avoid verdicts other parents received. Filter by toys and verdict; signed-in members see their own submissions." },
      { property: "og:title", content: "Parent answers | Chore Match" },
      { property: "og:description", content: "Anonymous Buy, Wait and Avoid verdicts from other parents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AnswersPage,
});

const BUDGET_ORDER: Record<string, number> = { up_to_5k: 1, up_to_20k: 2, over_20k: 3 };

function AnswersPage() {
  const { tab } = Route.useSearch();
  const { user } = useAuth();
  const active: Tab = tab === "mine" && user ? "mine" : "everyone";

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Answers</p>
      <h1 className="mt-3 text-3xl font-semibold md:text-5xl">What parents were told</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">Every answer from the tool, without names or emails.{user ? " Your own submissions are in “Mine”." : ""}</p>

      <div className="mt-8 inline-flex rounded-full border border-border bg-surface p-1">
        <Link to="/answers" search={{ tab: undefined }} className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold ${active === "everyone" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Everyone</Link>
        {user ? (
          <Link to="/answers" search={{ tab: "mine" }} className={`inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold ${active === "mine" ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>Mine</Link>
        ) : (
          <Link to="/login" className="inline-flex min-h-10 items-center rounded-full px-4 text-sm font-semibold text-muted-foreground">Mine (sign in)</Link>
        )}
      </div>

      {active === "everyone" ? <Everyone /> : <Mine userId={user!.id} />}
    </div>
  );
}

function Everyone() {
  const [verdict, setVerdict] = useState("all");
  const [toy, setToy] = useState("all");
  const [sort, setSort] = useState("newest");
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["public-answers"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("public_match_answers");
      if (error) throw error;
      return data ?? [];
    },
  });
  const rows = useMemo(() => {
    const l = data.filter((r) => (verdict === "all" || r.verdict === verdict) && (toy === "all" || r.toy_types === toy));
    return [...l].sort((a, b) => {
      if (sort === "oldest") return a.created_at.localeCompare(b.created_at);
      if (sort === "budget") return (BUDGET_ORDER[b.budget] ?? 0) - (BUDGET_ORDER[a.budget] ?? 0);
      return b.created_at.localeCompare(a.created_at);
    });
  }, [data, verdict, toy, sort]);

  const counts = useMemo(() => ({
    buy: data.filter((r) => r.verdict === "buy").length,
    wait: data.filter((r) => r.verdict === "wait").length,
    avoid: data.filter((r) => r.verdict === "avoid").length,
  }), [data]);

  return (
    <div className="mt-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <p className="text-sm text-muted-foreground">{data.length} answers · {counts.buy} buy · {counts.wait} wait · {counts.avoid} avoid</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 md:ml-auto md:flex">
          <Select value={verdict} onValueChange={setVerdict}>
            <SelectTrigger className={`${inputCls} md:w-36`} aria-label="Filter by verdict"><SelectValue placeholder="All verdicts" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All verdicts</SelectItem><SelectItem value="buy">Buy</SelectItem><SelectItem value="wait">Wait</SelectItem><SelectItem value="avoid">Avoid</SelectItem>
            </SelectContent>
          </Select>
          <Select value={toy} onValueChange={setToy}>
            <SelectTrigger className={`${inputCls} md:w-48`} aria-label="Filter by toys"><SelectValue placeholder="All toys" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All toys</SelectItem>{TOY_OPTIONS.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={setSort}>
            <SelectTrigger className={`${inputCls} md:w-40`} aria-label="Sort"><SelectValue placeholder="Newest first" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem><SelectItem value="oldest">Oldest first</SelectItem><SelectItem value="budget">Highest budget</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {isLoading && <p className="mt-8 text-sm text-muted-foreground">Loading answers…</p>}
      {error && <p className="mt-8 text-sm text-destructive">We couldn't load answers. Please refresh.</p>}
      {!isLoading && rows.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No answers yet{verdict !== "all" || toy !== "all" ? " for these filters" : ""}. <Link to="/" hash="match" className="font-semibold text-primary">Be the first</Link>.
        </div>
      )}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => (
          <article key={r.id} className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between"><VerdictBadge verdict={r.verdict} /><span className="text-xs text-muted-foreground">{fmtDate(r.created_at)}</span></div>
            <p className="mt-3 font-semibold">{labelFor(TOY_OPTIONS, r.toy_types)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{labelFor(FLOOR_OPTIONS, r.floors)} · {labelFor(SURFACE_OPTIONS, r.floor_surface)} · {labelFor(BUDGET_OPTIONS, r.budget)}</p>
            {r.robot_name && <p className="mt-3 text-xs text-muted-foreground">Best option shown: <span className="text-foreground">{r.robot_name}</span></p>}
          </article>
        ))}
      </div>
    </div>
  );
}

function Mine({ userId }: { userId: string }) {
  const answers = useQuery({
    queryKey: ["mine-answers", userId],
    queryFn: async () => (await supabase.from("match_submissions").select("*").eq("user_id", userId).order("created_at", { ascending: false })).data ?? [],
  });
  const bookings = useQuery({
    queryKey: ["mine-bookings", userId],
    queryFn: async () => (await supabase.from("bookings").select("*").eq("user_id", userId).order("preferred_date", { ascending: false })).data ?? [],
  });
  const help = useQuery({
    queryKey: ["mine-help", userId],
    queryFn: async () => (await supabase.from("programming_requests").select("*").eq("user_id", userId).order("created_at", { ascending: false })).data ?? [],
  });
  const gifts = useQuery({
    queryKey: ["mine-gifts", userId],
    queryFn: async () => (await supabase.from("gift_card_orders").select("*").eq("user_id", userId).order("created_at", { ascending: false })).data ?? [],
  });

  return (
    <div className="mt-8 grid gap-10">
      <Section title="My answers" count={answers.data?.length} empty="You haven't used the tool while signed in yet.">
        {answers.data?.map((r) => (
          <article key={r.id} className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between"><VerdictBadge verdict={r.verdict} /><span className="text-xs text-muted-foreground">{fmtDate(r.created_at)}</span></div>
            <p className="mt-3 font-semibold">{labelFor(TOY_OPTIONS, r.toy_types)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{labelFor(FLOOR_OPTIONS, r.floors)} · {labelFor(SURFACE_OPTIONS, r.floor_surface)} · {labelFor(BUDGET_OPTIONS, r.budget)}</p>
            {r.robot_name && <p className="mt-2 text-xs text-muted-foreground">Best option: {r.robot_name}</p>}
            {r.email && <p className="mt-1 text-xs text-muted-foreground">Updates to {r.email}{r.unsubscribed_at ? " (unsubscribed)" : ""}</p>}
          </article>
        ))}
      </Section>
      <Section title="My visits" count={bookings.data?.length} empty="No visits booked yet.">
        {bookings.data?.map((b) => (
          <article key={b.id} className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between"><StatusPill>{optionLabel(BOOKING_STATUSES, b.status)}</StatusPill><span className="text-xs text-muted-foreground">{fmtDate(b.preferred_date)} · {b.preferred_time}</span></div>
            <p className="mt-3 font-semibold">{optionLabel(SERVICE_OPTIONS, b.service)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{b.robot_model}</p>
          </article>
        ))}
      </Section>
      <Section title="My programming requests" count={help.data?.length} empty="No programming requests yet.">
        {help.data?.map((h) => (
          <article key={h.id} className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between"><StatusPill>{optionLabel(HELP_STATUSES, h.status)}</StatusPill><span className="text-xs text-muted-foreground">{fmtDate(h.created_at)}</span></div>
            <p className="mt-3 font-semibold">{optionLabel(GOAL_OPTIONS, h.goal)}</p>
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{h.robot_model} — {h.details}</p>
          </article>
        ))}
      </Section>
      <Section title="My gift cards" count={gifts.data?.length} empty="No gift card orders yet.">
        {gifts.data?.map((g) => (
          <article key={g.id} className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between"><StatusPill>{optionLabel(GIFT_STATUSES, g.status)}</StatusPill><span className="text-xs text-muted-foreground">{fmtDate(g.created_at)}</span></div>
            <p className="mt-3 font-display text-2xl font-bold">${g.amount_usd}</p>
            <p className="mt-1 text-sm text-muted-foreground">{g.status === "awaiting_payment" ? "Code released after payment" : `Code ${g.code}`}</p>
          </article>
        ))}
      </Section>
    </div>
  );
}

function Section({ title, count, empty, children }: { title: string; count?: number; empty: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold">{title} <span className="text-sm font-normal text-muted-foreground">{count ?? ""}</span></h2>
      {count === 0 ? <p className="mt-3 text-sm text-muted-foreground">{empty}</p> : <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>}
    </section>
  );
}
