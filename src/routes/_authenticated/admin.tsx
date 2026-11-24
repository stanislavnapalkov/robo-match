import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { BUDGET_OPTIONS, FLOOR_OPTIONS, SURFACE_OPTIONS, TOY_OPTIONS, labelFor } from "@/lib/verdict";
import {
  BOOKING_STATUSES, GIFT_STATUSES, GOAL_OPTIONS, HELP_STATUSES, SERVICE_OPTIONS, fmtDate, optionLabel,
} from "@/lib/form-options";
import { VerdictBadge } from "@/components/site/VerdictBadge";
import { inputCls } from "@/components/site/Field";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({ meta: [{ title: "Admin dashboard | Chore Match" }, { name: "description", content: "Review visit bookings, match answers and gift card orders." }, { name: "robots", content: "noindex" }] }),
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
  const oldRequests = useTable("programming_requests");
  const gifts = useTable("gift_card_orders");

  const visits = useMemo(() => toVisits(bookings.data ?? [], []), [bookings.data]);
  const helpRows = useMemo(() => toVisits([], oldRequests.data ?? []), [oldRequests.data]);

  const stats = [
    { k: visits.filter((v) => v.status === "pending" || v.status === "new").length, v: "Pending visits" },
    { k: visits.filter((v) => v.status === "confirmed" || v.status === "in_progress").length, v: "Confirmed visits" },
    { k: answers.data?.length ?? 0, v: "Answers" },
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

      <Tabs defaultValue="users" className="mt-8">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 rounded-2xl bg-surface p-1">
          <TabsTrigger value="users" className="min-h-9 rounded-xl">Users</TabsTrigger>
          <TabsTrigger value="bookings" className="min-h-9 rounded-xl">Bookings</TabsTrigger>
          <TabsTrigger value="answers" className="min-h-9 rounded-xl">Answers</TabsTrigger>
          <TabsTrigger value="help" className="min-h-9 rounded-xl">Programming help</TabsTrigger>
          <TabsTrigger value="gifts" className="min-h-9 rounded-xl">Gift cards</TabsTrigger>
        </TabsList>
        <TabsContent value="users"><UsersTable /></TabsContent>
        <TabsContent value="bookings"><BookingsTable rows={visits} loading={bookings.isLoading} /></TabsContent>
        <TabsContent value="help"><BookingsTable rows={helpRows} loading={oldRequests.isLoading} /></TabsContent>
        <TabsContent value="answers"><AnswersTable rows={answers.data ?? []} loading={answers.isLoading} /></TabsContent>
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

type DeletableTable = "bookings" | "match_submissions" | "programming_requests" | "gift_card_orders";
function useDelete(table: DeletableTable) {
  const qc = useQueryClient();
  return async (id: string) => {
    if (!window.confirm("Delete this record permanently?")) return;
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) return toast.error("Couldn't delete.");
    qc.setQueryData<Array<{ id: string }>>(["admin", table], (old) => old?.filter((r) => r.id !== id));
    toast.success("Deleted");
  };
}

function DeleteBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="inline-flex size-9 items-center justify-center rounded-lg border border-border text-muted-foreground hover:border-destructive hover:text-destructive">
      <Trash2 className="size-4" />
    </button>
  );
}

type UserRow = { id: string; email: string; full_name: string | null; created_at: string; confirmed_at: string | null; last_sign_in_at: string | null; is_admin: boolean };
function UsersTable() {
  const qc = useQueryClient();
  const users = useQuery({
    queryKey: ["admin", "users"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_users");
      if (error) throw error;
      return data as UserRow[];
    },
  });
  const remove = async (u: UserRow) => {
    if (!window.confirm(`Delete the account ${u.email}? This can't be undone.`)) return;
    const { error } = await supabase.rpc("admin_delete_user", { _user_id: u.id });
    if (error) return toast.error(error.message.includes("yourself") ? "You can't delete your own account." : "Couldn't delete user.");
    qc.setQueryData<UserRow[]>(["admin", "users"], (old) => old?.filter((r) => r.id !== u.id));
    toast.success("User deleted");
  };
  const rows = users.data ?? [];
  return (
    <Wrap loading={users.isLoading} empty={rows.length === 0}>
      <table className="w-full min-w-[800px] text-sm">
        <thead className="bg-surface"><tr><th className={th}>Email</th><th className={th}>Name</th><th className={th}>Role</th><th className={th}>Signed up</th><th className={th}>Email confirmed</th><th className={th}>Last sign-in</th><th className={th}></th></tr></thead>
        <tbody>
          {rows.map((u) => (
            <tr key={u.id} className="border-t border-border">
              <td className={td}>{u.email}</td>
              <td className={td}>{u.full_name ?? "—"}</td>
              <td className={td}>{u.is_admin ? "Admin" : "Member"}</td>
              <td className={td}>{fmtDate(u.created_at)}</td>
              <td className={td}>{u.confirmed_at ? fmtDate(u.confirmed_at) : "Not yet"}</td>
              <td className={td}>{fmtDate(u.last_sign_in_at)}</td>
              <td className={td}><DeleteBtn label={`Delete ${u.email}`} onClick={() => remove(u)} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </Wrap>
  );
}

function Wrap({ children, loading, empty }: { children: React.ReactNode; loading: boolean; empty: boolean }) {
  if (loading) return <p className="mt-6 text-sm text-muted-foreground">Loading…</p>;
  if (empty) return <p className="mt-6 rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Nothing here yet.</p>;
  return <div className="mt-4 overflow-x-auto rounded-2xl border border-border">{children}</div>;
}

type Booking = { id: string; robot_model: string; owner_name: string; email: string; phone: string; service: string; preferred_date: string; preferred_time: string; notes: string | null; status: string; created_at: string };
type OldRequest = { id: string; name: string; email: string; robot_model: string; goal: string; details: string; status: string; created_at: string };
type VisitRow = {
  id: string;
  source: StatusTable;
  robot_model: string;
  owner_name: string;
  email: string;
  phone: string;
  service: string;
  date: string | null;
  time: string | null;
  notes: string | null;
  status: string;
  created_at: string;
  statuses: readonly { value: string; label: string }[];
};

function toVisits(bookings: Booking[], oldRequests: OldRequest[]): VisitRow[] {
  return [
    ...bookings.map((b) => ({
      id: b.id,
      source: "bookings" as StatusTable,
      robot_model: b.robot_model,
      owner_name: b.owner_name,
      email: b.email,
      phone: b.phone,
      service: optionLabel(SERVICE_OPTIONS, b.service),
      date: b.preferred_date,
      time: b.preferred_time,
      notes: b.notes,
      status: b.status,
      created_at: b.created_at,
      statuses: BOOKING_STATUSES,
    })),
    ...oldRequests.map((r) => ({
      id: r.id,
      source: "programming_requests" as StatusTable,
      robot_model: r.robot_model,
      owner_name: r.name,
      email: r.email,
      phone: "—",
      service: optionLabel(GOAL_OPTIONS, r.goal),
      date: null,
      time: null,
      notes: r.details,
      status: r.status,
      created_at: r.created_at,
      statuses: HELP_STATUSES,
    })),
  ];
}

const STATUS_FILTERS = [...BOOKING_STATUSES, ...HELP_STATUSES];

function BookingsTable({ rows, loading }: { rows: VisitRow[]; loading: boolean }) {
  const update = useStatusUpdate("bookings");
  const updateOld = useStatusUpdate("programming_requests");
  const delB = useDelete("bookings");
  const delOld = useDelete("programming_requests");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("date");
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const s = q.toLowerCase();
    const l = rows.filter((r) => (status === "all" || r.status === status) && (!s || `${r.owner_name} ${r.email} ${r.robot_model}`.toLowerCase().includes(s)));
    return [...l].sort((a, b) => (
      sort === "date"
        ? `${a.date ?? "9999-12-31"}T${a.time ?? "23:59"}`.localeCompare(`${b.date ?? "9999-12-31"}T${b.time ?? "23:59"}`)
        : b.created_at.localeCompare(a.created_at)
    ));
  }, [rows, status, sort, q]);
  return (
    <>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <input aria-label="Search bookings" placeholder="Search owner, email, robot" className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className={inputCls} aria-label="Filter by status"><SelectValue placeholder="All statuses" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>{STATUS_FILTERS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger className={inputCls} aria-label="Sort"><SelectValue placeholder="Visit date (soonest)" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="date">Visit date (soonest)</SelectItem><SelectItem value="created">Newest requests</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Wrap loading={loading} empty={list.length === 0}>
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-surface"><tr><th className={th}>Robot</th><th className={th}>Owner</th><th className={th}>Service</th><th className={th}>Date</th><th className={th}>Time</th><th className={th}>Status</th><th className={th}></th></tr></thead>
          <tbody>
            {list.map((b) => (
              <tr key={b.id} className="border-t border-border">
                <td className={td}><span className="font-medium">{b.robot_model}</span>{b.notes && <p className="mt-1 max-w-xs text-xs text-muted-foreground">{b.notes}</p>}</td>
                <td className={td}>{b.owner_name}<p className="text-xs text-muted-foreground">{b.email}<br />{b.phone}</p></td>
                <td className={td}>{b.service}</td>
                <td className={td}>{b.date ? fmtDate(`${b.date}T00:00:00`) : "—"}</td>
                <td className={td}>{b.time ?? "—"}</td>
                <td className={td}>
                  <select
                    aria-label={`Status for ${b.owner_name}`}
                    className={selectCls}
                    value={b.status}
                    onChange={(e) => (b.source === "bookings" ? update(b.id, { status: e.target.value }) : updateOld(b.id, { status: e.target.value }))}
                  >
                    {b.statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </select>
                </td>
                <td className={td}><DeleteBtn label={`Delete request from ${b.owner_name}`} onClick={() => (b.source === "bookings" ? delB(b.id) : delOld(b.id))} /></td>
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
  const del = useDelete("match_submissions");
  const list = rows.filter((r) => (verdict === "all" || r.verdict === verdict) && (!emailOnly || r.email));
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Select value={verdict} onValueChange={setVerdict}>
          <SelectTrigger className={`${inputCls} w-44`} aria-label="Filter by verdict"><SelectValue placeholder="All verdicts" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All verdicts</SelectItem><SelectItem value="buy">Buy</SelectItem><SelectItem value="wait">Wait</SelectItem><SelectItem value="avoid">Avoid</SelectItem>
          </SelectContent>
        </Select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={emailOnly} onChange={(e) => setEmailOnly(e.target.checked)} className="size-4 accent-primary" /> Only with email</label>
      </div>
      <Wrap loading={loading} empty={list.length === 0}>
        <table className="w-full min-w-[1000px] text-sm">
          <thead className="bg-surface"><tr><th className={th}>Date</th><th className={th}>Email</th><th className={th}>Toys</th><th className={th}>Home</th><th className={th}>Budget</th><th className={th}>Verdict</th><th className={th}>Robot</th><th className={th}>Signed up / confirmed / unsubscribed</th><th className={th}></th></tr></thead>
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
                <td className={td}><DeleteBtn label="Delete answer" onClick={() => del(r.id)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Wrap>
    </>
  );
}

type GiftRow = { id: string; amount_usd: number; buyer_name: string; buyer_email: string; recipient_name: string | null; recipient_email: string | null; code: string; status: string; paid_at: string | null; sent_at: string | null; created_at: string };
function GiftsTable({ rows, loading }: { rows: GiftRow[]; loading: boolean }) {
  const update = useStatusUpdate("gift_card_orders");
  const del = useDelete("gift_card_orders");
  const total = rows.filter((r) => r.status === "paid" || r.status === "sent").reduce((s, r) => s + r.amount_usd, 0);
  return (
    <>
      <p className="mt-4 text-sm text-muted-foreground">Paid so far: <b className="text-foreground">${total}</b></p>
      <Wrap loading={loading} empty={rows.length === 0}>
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-surface"><tr><th className={th}>Date</th><th className={th}>Amount</th><th className={th}>Buyer</th><th className={th}>Recipient</th><th className={th}>Code</th><th className={th}>Status</th><th className={th}></th></tr></thead>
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
                <td className={td}><DeleteBtn label={`Delete gift card for ${g.buyer_name}`} onClick={() => del(g.id)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Wrap>
    </>
  );
}
