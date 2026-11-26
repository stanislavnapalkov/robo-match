import { motion } from "framer-motion";
import { Check, Eye, RefreshCw, ScanSearch } from "lucide-react";
import type { ExplorerStage } from "@/lib/explorer-progress";

const STEPS = [
  { label: "See an example", icon: Eye },
  { label: "Get my verdict", icon: ScanSearch },
  { label: "Return another day", icon: RefreshCw },
];

const LEVEL_NAMES = ["Curious parent", "Reality checker", "Fresh eyes"] as const;

export function ExplorerProgress({ stage }: { stage: ExplorerStage }) {
  const message = stage === 1
    ? "Example unlocked. Get your own verdict to reach level 2 — no account needed."
    : stage === 2
      ? "Verdict unlocked. Return another day for a fresh check and earn the Fresh-eyes badge."
      : "Fresh-eyes badge earned. You came back for a new check, when a robot answer is most useful.";

  return (
    <section aria-labelledby="explorer-progress-title" className="rounded-3xl border border-primary/25 bg-accent p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-foreground">Your fresh-check journey</p>
          <h3 id="explorer-progress-title" className="mt-1 text-base font-semibold">Level {stage} · {LEVEL_NAMES[stage - 1]}</h3>
        </div>
        <span className="rounded-full border border-primary/30 px-3 py-1 text-xs font-bold text-accent-foreground">{stage} of 3</span>
      </div>
      <div
        role="progressbar"
        aria-label="Fresh-check journey"
        aria-valuemin={0}
        aria-valuemax={3}
        aria-valuenow={stage}
        className="mt-4 h-2 overflow-hidden rounded-full bg-secondary"
      >
        <motion.div
          className="h-full rounded-full bg-primary"
          initial={false}
          animate={{ width: `${(stage / 3) * 100}%` }}
          transition={{ type: "spring", stiffness: 180, damping: 24 }}
        />
      </div>
      <ol className="mt-4 grid grid-cols-3 gap-2">
        {STEPS.map((step, index) => {
          const complete = index < stage;
          const Icon = complete ? Check : step.icon;
          return (
            <li key={step.label} className={complete ? "text-foreground" : "text-muted-foreground"}>
              <span className={`grid size-7 place-items-center rounded-full border ${complete ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface"}`}>
                <Icon className="size-3.5" aria-hidden />
              </span>
              <span className="mt-2 block text-[11px] font-medium leading-snug">{step.label}</span>
            </li>
          );
        })}
      </ol>
      <p aria-live="polite" className="mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">{message}</p>
    </section>
  );
}
