import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { builtInRules, familyRobots, priceOf, type Robot } from "@/lib/verdict";
import { RobotCard } from "@/components/site/RobotCard";
import { inputCls } from "@/components/site/Field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/robots")({
  head: () => ({
    meta: [
      { title: "Home robot list — prices, status & who can buy | Chore Match" },
      { name: "description", content: "Every humanoid and home robot we track: who it's sold to, status, delivered price estimate, grip and last-checked date." },
      { property: "og:title", content: "Home robot list | Chore Match" },
      { property: "og:description", content: "Who each robot is sold to, its status, delivered price and grip — with sources and last-checked dates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RobotsPage,
});

const HANDS: Record<string, string> = { included: "Hands", "fixed-grippers": "Fixed grippers", optional: "Hands optional", none: "No hands" };
const WHO: Record<string, string> = { anyone: "Anyone", business: "Businesses", research: "Researchers", restricted: "Restricted" };

function RobotsPage() {
  const [scope, setScope] = useState<"family" | "all">("family");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"price" | "name">("price");

  const list = useMemo(() => {
    let l: Robot[] = scope === "family" ? familyRobots(builtInRules) : builtInRules.robots;
    if (q.trim()) {
      const s = q.toLowerCase();
      l = l.filter((r) => `${r.name} ${r.maker}`.toLowerCase().includes(s));
    }
    return [...l].sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : (priceOf(a) ?? Infinity) - (priceOf(b) ?? Infinity)));
  }, [scope, q, sort]);

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 md:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Robot list</p>
      <h1 className="mt-3 text-3xl font-semibold md:text-5xl">Every robot we track</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        Only robots sold to families count toward your verdict. Prices are estimates, checked by hand · last check {builtInRules.lastChecked}.
      </p>

      <div className="mt-8 flex flex-col gap-3 md:flex-row md:items-center">
        <div className="inline-flex rounded-full border border-border bg-surface p-1">
          {(["family", "all"] as const).map((s) => (
            <button key={s} onClick={() => setScope(s)} aria-pressed={scope === s}
              className={`min-h-10 rounded-full px-4 text-sm font-semibold transition ${scope === s ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {s === "family" ? `Sold to families (${familyRobots(builtInRules).length})` : `All (${builtInRules.robots.length})`}
            </button>
          ))}
        </div>
        <div className="relative md:ml-auto md:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search robot or maker" className={`${inputCls} pl-10`} aria-label="Search robots" />
        </div>
        <Select value={sort} onValueChange={(v) => setSort(v as "price" | "name")}>
          <SelectTrigger className={`${inputCls} md:w-44`} aria-label="Sort robots"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="price">Lowest price first</SelectItem>
            <SelectItem value="name">Name A–Z</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {scope === "family" ? (
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {list.map((r) => <RobotCard key={r.slug} robot={r} />)}
        </div>
      ) : (
        <div className="mt-8 overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-surface text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr><th className="px-4 py-3">Robot</th><th className="px-4 py-3">Sold to</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">US delivered</th><th className="px-4 py-3">Grip</th><th className="px-4 py-3">Checked</th></tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.slug} className="border-t border-border">
                  <td className="px-4 py-3">
                    {r.source ? <a href={r.source} target="_blank" rel="noopener noreferrer" className="font-medium hover:text-primary">{r.name}</a> : <span className="font-medium">{r.name}</span>}
                    <div className="text-xs text-muted-foreground">{r.maker}</div>
                  </td>
                  <td className="px-4 py-3">{r.soldToFamilies ? "Families" : WHO[r.whoCanBuy] ?? r.whoCanBuy}</td>
                  <td className="px-4 py-3 capitalize">{r.status.replace(/-/g, " ")}</td>
                  <td className="px-4 py-3">{r.deliveredUsd != null ? `$${r.deliveredUsd.toLocaleString()}` : r.listPriceUsd != null ? `$${r.listPriceUsd.toLocaleString()} + shipping` : "—"}</td>
                  <td className="px-4 py-3">{HANDS[r.hands] ?? r.hands}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.lastChecked ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.length === 0 && <p className="mt-8 text-sm text-muted-foreground">No robots match that search.</p>}
    </div>
  );
}
