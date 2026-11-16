import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { BUDGET_OPTIONS, FLOOR_OPTIONS, SURFACE_OPTIONS, TOY_OPTIONS, labelFor } from "@/lib/verdict";
import {
  BOOKING_STATUSES, EXPERIENCE_OPTIONS, GIFT_STATUSES, GOAL_OPTIONS, HELP_STATUSES, SERVICE_OPTIONS, fmtDate, optionLabel,
} from "@/lib/form-options";
import { VerdictBadge } from "@/components/site/VerdictBadge";
import { inputCls } from "@/components/site/Field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin dashboard | Chore Match" }, { name: "description", content: "Review bookings, answers, programming requests and gift card orders." }, { name: "robots", content: "noindex" }] }),
  component: AdminPage,
});

const selectCls = "min-h-9 rounded-lg border border-input bg-surface px-2 text-sm text-foreground outline-none focus:border-primary";
const th = "px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground";
const td = "px-4 py-3 align-top";

function AdminPage() {
  const { isAdmin, loading } = useIsAdmin();
  if (loading) return <div className="mx-auto max-w-6xl px-5 py-14 text-sm text-muted-foreground">Checking access…</div>;
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <ShieldCheck className="mx-auto size-10 text-muted-foreground" />
        <h1 className="mt-4 text-2xl font-semibold">Admins only</h1>
        <p className="mt-2 text-sm text-muted-foreground">Your account doesn't have admin access.</p>
        <Link to="/" className="mt-6 inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-semibold">Back home</Link>
      </div>
    );
  }
  return <Dashboard />;
}

function useTable<T extends "bookings" | "match_submissions" | "programming_requests" | "gift_card_orders">(table: T) {
  return useQuery({
    queryKey: ["admin", table],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.from(table).select("*").order("created_at", { ascending: false }).limit(1000);
      if (error) throw error;
      return data;
    },
  });
}

function Dashboard() {
  const bookings = useTable("bookings");
  const answers = useTable("match_submissions");
  const help = useTable("programming_requests");
  const gifts = useTable("gift_card_orders");

  const stats = [
    { k: bookings.data?.filter((b) => b.status === "pending").length ?? 0, v: "Pending visits" },
    { k: answers.data?.length ?? 0, v: "Answers" },
    { k: help.data?.filter((h) => h.status === "new").length ?? 0, v: "New help requests" },
    { k: gifts.data?.filter((g) => g.status === "awaiting_payment").length ?? 0, v: "Gift cards awaiting payment" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 md:px-8">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary"><ShieldCheck className="size-3.5" /> Admin</p>
      <h1 className="mt-2 text-3xl font-semibold md:text-4xl">Dashboard</h1>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map((s) => (
          <div key={s.v} className="rounded-2xl border border-border bg-surface p-4">
            <p className="font-display text-2xl font-bold">{s.k}</p>
            <p className="text-xs text-muted-foreground">{s.v}</p>
          </div>
        ))}
      </div>

      <Tabs defaultValue="bookings" className="mt-8">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl bg-surface p-1">
          <TabsTrigger value="bookings" className="min-h-9 rounded-xl">Bookings</TabsTrigger>
          <TabsTrigger value="answers" className="min-h-9 rounded-xl">Answers</TabsTrigger>
          <TabsTrigger value="help" className="min-h-9 rounded-xl">Programming help</TabsTrigger>
          <TabsTrigger value="gifts" className="min-h-9 rounded-xl">Gift cards</TabsTrigger>
        </TabsList>
        <TabsContent value="bookings"><BookingsTable rows={bookings.data ?? []} loading={bookings.isLoading} /></TabsContent>
        <TabsContent value="answers"><AnswersTable rows={answers.data ?? []} loading={answers.isLoading} /></TabsContent>
        <TabsContent value="help"><HelpTable rows={help.data ?? []} loading={help.isLoading} /></TabsContent>
        <TabsContent value="gifts"><GiftsTable rows={gifts.data ?? []} loading={gifts.isLoading} /></TabsContent>
      </Tabs>
    </div>
  );
}

type StatusTable = "bookings" | "programming_requests" | "gift_card_orders";
type Patch = { status: string; paid_at?: string; sent_at?: string };
function runUpdate(table: StatusTable, id: string, patch: Patch) {
  if (table === "bookings") return supabase.from("bookings").update({ status: patch.status }).eq("id", id);
  if (table === "programming_requests") return supabase.from("programming_requests").update({ status: patch.status }).eq("id", id);
  return supabase.from("gift_card_orders").update(patch).eq("id", id);
}

function useStatusUpdate(table: StatusTable) {
  const qc = useQueryClient();
  return async (id: string, patch: Patch) => {
    const key = ["admin", table];
    const prev = qc.getQueryData<Array<{ id: string }>>(key);
    qc.setQueryData<Array<{ id: string }>>(key, (old) => old?.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const { error } = await runUpdate(table, id, patch);
    if (error) {
      qc.setQueryData(key, prev);
      toast.error("Couldn't update status.");
    } else toast.success("Status updated");
  };
}

function Wrap({ children, loading, empty }: { children: React.ReactNode; loading: boolean; empty: boolean }) {
  if (loading) return <p className="mt-6 text-sm text-muted-foreground">Loading…</p>;
  if (empty) return <p className="mt-6 rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Nothing here yet.</p>;
  return <div className="mt-4 overflow-x-auto rounded-2xl border border-border">{children}</div>;
}

type Booking = { id: string; robot_model: string; owner_name: string; email: string; phone: string; service: string; preferred_date: string; preferred_time: string; notes: string | null; status: string; created_at: string };
function BookingsTable({ rows, loading }: { rows: Booking[]; loading: boolean }) {
  const update = useStatusUpdate("bookings");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("date");
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.toLowerCase();
    const l = rows.filter((r) => (status === "all" || r.status === status) && (!s || `${r.owner_name} ${r.email} ${r.robot_model}`.toLowerCase().includes(s)));
    return [...l].sort((a, b) => (sort === "date" ? `${a.preferred_date}${a.preferred_time}`.localeCompare(`${b.preferred_date}${b.preferred_time}`) : b.created_at.localeCompare(a.created_at)));
  }, [rows, status, sort, q]);
  return (
    <>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <input aria-label="Search bookings" placeholder="Search owner, email, robot" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Filter by status" className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="all">All statuses</option>{BOOKING_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <select aria-label="Sort" className={inputCls} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="date">Visit date (soonest)</option><option value="created">Newest requests</option>
        </select>
      </div>
      <Wrap loading={loading} empty={list.length === 0}>
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-surface"><tr><th className={th}>Robot</th><th className={th}>Owner</th><th className={th}>Service</th><th className={th}>Date</th><th className={th}>Time</th><th className={th}>Status</th></tr></thead>
          <tbody>
            {list.map((b) => (
              <tr key={b.id} className="border-t border-border">
                <td className={td}><span className="font-medium">{b.robot_model}</span>{b.notes && <p className="mt-1 max-w-xs text-xs text-muted-foreground">{b.notes}</p>}</td>
                <td className={td}>{b.owner_name}<p className="text-xs text-muted-foreground">{b.email}<br />{b.phone}</p></td>
                <td className={td}>{optionLabel(SERVICE_OPTIONS, b.service)}</td>
                <td className={td}>{fmtDate(`${b.preferred_date}T00:00:00`)}</td>
                <td className={td}>{b.preferred_time}</td>
                <td className={td}>
                  <select aria-label={`Status for ${b.owner_name}`} className={selectCls} value={b.status} onChange={(e) => update(b.id, { status: e.target.value })}>
                    {BOOKING_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Wrap>
    </>
  );
}

type Answer = { id: string; email: string | null; toy_types: string; floors: string; floor_surface: string; budget: string; verdict: string; robot_name: string | null; signed_up_at: string | null; confirmed_at: string | null; unsubscribed_at: string | null; created_at: string; user_id: string | null };
function AnswersTable({ rows, loading }: { rows: Answer[]; loading: boolean }) {
  const [verdict, setVerdict] = useState("all");
  const [emailOnly, setEmailOnly] = useState(false);
  const list = rows.filter((r) => (verdict === "all" || r.verdict === verdict) && (!emailOnly || r.email));
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <select aria-label="Filter by verdict" className={`${inputCls} w-44`} value={verdict} onChange={(e) => setVerdict(e.target.value)}>
          <option value="all">All verdicts</option><option value="buy">Buy</option><option value="wait">Wait</option><option value="avoid">Avoid</option>
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={emailOnly} onChange={(e) => setEmailOnly(e.target.checked)} className="size-4 accent-primary" /> Only with email</label>
      </div>
      <Wrap loading={loading} empty={list.length === 0}>
        <table className="w-full min-w-[1000px] text-sm">
          <thead className="bg-surface"><tr><th className={th}>Date</th><th className={th}>Email</th><th className={th}>Toys</th><th className={th}>Home</th><th className={th}>Budget</th><th className={th}>Verdict</th><th className={th}>Robot</th><th className={th}>Signed up / confirmed / unsubscribed</th></tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.id} className="border-t border-border">
                <td className={td}>{fmtDate(r.created_at)}</td>
                <td className={td}>{r.email ?? <span className="text-muted-foreground">—</span>}{r.user_id && <p className="text-xs text-muted-foreground">member</p>}</td>
                <td className={td}>{labelFor(TOY_OPTIONS, r.toy_types)}</td>
                <td className={td}>{labelFor(FLOOR_OPTIONS, r.floors)}, {labelFor(SURFACE_OPTIONS, r.floor_surface)}</td>
                <td className={td}>{labelFor(BUDGET_OPTIONS, r.budget)}</td>
                <td className={td}><VerdictBadge verdict={r.verdict} /></td>
                <td className={td}>{r.robot_name ?? "—"}</td>
                <td className={`${td} text-xs text-muted-foreground`}>{fmtDate(r.signed_up_at)} / {fmtDate(r.confirmed_at)} / {fmtDate(r.unsubscribed_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Wrap>
    </>
  );
}

type Help = { id: string; name: string; email: string; robot_model: string; goal: string; experience: string; details: string; status: string; created_at: string };
function HelpTable({ rows, loading }: { rows: Help[]; loading: boolean }) {
  const update = useStatusUpdate("programming_requests");
  return (
    <Wrap loading={loading} empty={rows.length === 0}>
      <table className="w-full min-w-[900px] text-sm">
        <thead className="bg-surface"><tr><th className={th}>Date</th><th className={th}>From</th><th className={th}>Robot & goal</th><th className={th}>Details</th><th className={th}>Status</th></tr></thead>
        <tbody>
          {rows.map((h) => (
            <tr key={h.id} className="border-t border-border">
              <td className={td}>{fmtDate(h.created_at)}</td>
              <td className={td}>{h.name}<p className="text-xs text-muted-foreground">{h.email}<br />{optionLabel(EXPERIENCE_OPTIONS, h.experience)}</p></td>
              <td className={td}>{h.robot_model}<p className="text-xs text-muted-foreground">{optionLabel(GOAL_OPTIONS, h.goal)}</p></td>
              <td className={`${td} max-w-sm whitespace-pre-wrap text-muted-foreground`}>{h.details}</td>
              <td className={td}>
                <select aria-label={`Status for ${h.name}`} className={selectCls} value={h.status} onChange={(e) => update(h.id, { status: e.target.value })}>
                  {HELP_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Wrap>
  );
}

type GiftRow = { id: string; amount_usd: number; buyer_name: string; buyer_email: string; recipient_name: string | null; recipient_email: string | null; code: string; status: string; paid_at: string | null; sent_at: string | null; created_at: string };
function GiftsTable({ rows, loading }: { rows: GiftRow[]; loading: boolean }) {
  const update = useStatusUpdate("gift_card_orders");
  const total = rows.filter((r) => r.status === "paid" || r.status === "sent").reduce((s, r) => s + r.amount_usd, 0);
  return (
    <>
      <p className="mt-4 text-sm text-muted-foreground">Paid so far: <b className="text-foreground">${total}</b></p>
      <Wrap loading={loading} empty={rows.length === 0}>
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-surface"><tr><th className={th}>Date</th><th className={th}>Amount</th><th className={th}>Buyer</th><th className={th}>Recipient</th><th className={th}>Code</th><th className={th}>Status</th></tr></thead>
          <tbody>
            {rows.map((g) => (
              <tr key={g.id} className="border-t border-border">
                <td className={td}>{fmtDate(g.created_at)}</td>
                <td className={`${td} font-display font-semibold`}>${g.amount_usd}</td>
                <td className={td}>{g.buyer_name}<p className="text-xs text-muted-foreground">{g.buyer_email}</p></td>
                <td className={td}>{g.recipient_name ?? "—"}<p className="text-xs text-muted-foreground">{g.recipient_email ?? ""}</p></td>
                <td className={`${td} font-mono text-xs`}>{g.code}</td>
                <td className={td}>
                  <select aria-label={`Status for ${g.buyer_name}`} className={selectCls} value={g.status}
                    onChange={(e) => {
                      const s = e.target.value;
                      const now = new Date().toISOString();
                      update(g.id, { status: s, ...(s === "paid" && !g.paid_at ? { paid_at: now } : {}), ...(s === "sent" && !g.sent_at ? { sent_at: now } : {}) });
                    }}>
                    {GIFT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Wrap>
    </>
  );
}
