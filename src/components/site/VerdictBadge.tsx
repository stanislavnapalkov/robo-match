const STYLE: Record<string, string> = {
  buy: "bg-buy text-verdict-foreground",
  wait: "bg-wait text-verdict-foreground",
  avoid: "bg-avoid text-verdict-foreground",
};
export function VerdictBadge({ verdict }: { verdict: string }) {
  return <span className={`rounded-md px-2 py-0.5 text-xs font-bold uppercase ${STYLE[verdict] ?? "bg-muted"}`}>{verdict}</span>;
}
export function StatusPill({ children }: { children: string }) {
  return <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium">{children}</span>;
}
