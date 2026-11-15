import { ExternalLink } from "lucide-react";
import { type Robot, priceLine, priceHistoryLine, statusLabel } from "@/lib/verdict";

export function RobotCard({ robot, eyebrow, tone = "default" }: { robot: Robot; eyebrow?: string; tone?: "default" | "highlight" }) {
  const history = priceHistoryLine(robot);
  return (
    <article className={`rounded-2xl border p-5 ${tone === "highlight" ? "border-primary/40 bg-accent" : "border-border bg-surface"}`}>
      {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{eyebrow}</p>}
      <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
        <h4 className="font-display text-base font-semibold">{robot.name}</h4>
        <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium">{statusLabel(robot)}</span>
      </div>
      <dl className="mt-3 grid gap-1.5 text-sm">
        <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted-foreground">Price</dt><dd className="font-medium">{priceLine(robot)}</dd></div>
        {robot.shipDate && <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted-foreground">Ships</dt><dd>{robot.shipDate}</dd></div>}
        {robot.regionNote && <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted-foreground">Note</dt><dd>{robot.regionNote}</dd></div>}
        {robot.proofNote && <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted-foreground">Toys</dt><dd>{robot.proofNote}</dd></div>}
      </dl>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {history && <span>{history}</span>}
        {robot.lastChecked && <span>Last checked {robot.lastChecked}</span>}
        {robot.source && (
          <a href={robot.source} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline-offset-2 hover:text-primary hover:underline">
            Source <ExternalLink className="size-3" />
          </a>
        )}
      </p>
    </article>
  );
}
