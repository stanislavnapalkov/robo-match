import rulesData from "@/data/robot-rules.json";

export type ToyChoice = "lego" | "blocks" | "cars" | "plush" | "mix";
export type Floors = "one" | "upstairs";
export type Surface = "hard" | "carpet" | "both";
export type Budget = "up_to_5k" | "up_to_20k" | "over_20k";
export type Verdict = "buy" | "wait" | "avoid";
export type Proof = "homes" | "demo" | "none";
export type Need = "lego" | "blocks" | "cars" | "plush" | "stairs" | "carpet";

export interface Answers {
  toys: ToyChoice;
  floors: Floors;
  surface: Surface;
  budget: Budget;
}

export interface Robot {
  slug: string;
  name: string;
  maker: string;
  status: string;
  whoCanBuy: string;
  formFactor: string;
  hands: string;
  listPriceUsd: number | null;
  deliveredUsd: number | null;
  deliveredRoute: string | null;
  shipsToUs: string;
  uses: string | null;
  lastChecked: string | null;
  source: string | null;
  soldToFamilies: boolean;
  shipped?: boolean;
  shipDate?: string;
  regionNote?: string;
  proof?: Partial<Record<Need, Proof>>;
  proofNote?: string;
  priceHistory?: { date: string; usd: number | null }[];
}

export interface RobotRules {
  lastChecked: string;
  robots: Robot[];
}

export const builtInRules = rulesData as RobotRules;

export const TOY_OPTIONS: { value: ToyChoice; label: string }[] = [
  { value: "lego", label: "Lego and small pieces" },
  { value: "blocks", label: "Big blocks" },
  { value: "cars", label: "Toy cars" },
  { value: "plush", label: "Stuffed animals" },
  { value: "mix", label: "A mix of everything" },
];
export const FLOOR_OPTIONS: { value: Floors; label: string }[] = [
  { value: "one", label: "One floor" },
  { value: "upstairs", label: "Upstairs too" },
];
export const SURFACE_OPTIONS: { value: Surface; label: string }[] = [
  { value: "hard", label: "Hard floors" },
  { value: "carpet", label: "Carpet" },
  { value: "both", label: "Both" },
];
export const BUDGET_OPTIONS: { value: Budget; label: string }[] = [
  { value: "up_to_5k", label: "Up to $5,000" },
  { value: "up_to_20k", label: "Up to $20,000" },
  { value: "over_20k", label: "More than $20,000" },
];

export const NEED_LABEL: Record<Need, string> = {
  lego: "Lego",
  blocks: "big blocks",
  cars: "toy cars",
  plush: "stuffed animals",
  stairs: "stairs",
  carpet: "carpet",
};

const BUDGET_MAX: Record<Budget, number> = {
  up_to_5k: 5000,
  up_to_20k: 20000,
  over_20k: Number.POSITIVE_INFINITY,
};

const GRIP_RANK: Record<string, number> = { included: 3, "fixed-grippers": 2, optional: 1, none: 0 };

export function needsFor(a: Answers): Need[] {
  const toys: Need[] = a.toys === "mix" ? ["lego", "blocks", "cars", "plush"] : [a.toys];
  const needs = [...toys];
  if (a.floors === "upstairs") needs.push("stairs");
  if (a.surface !== "hard") needs.push("carpet");
  return needs;
}

/** Price used for budget checks: delivered estimate, else list price (shipping not published). */
export function priceOf(r: Robot): number | null {
  return r.deliveredUsd ?? r.listPriceUsd;
}

function proofOf(r: Robot, n: Need): Proof {
  return r.proof?.[n] ?? "none";
}

function proofScore(r: Robot, needs: Need[]) {
  return needs.reduce((s, n) => s + (proofOf(r, n) === "homes" ? 2 : proofOf(r, n) === "demo" ? 1 : 0), 0);
}

function inRange(r: Robot, b: Budget) {
  const p = priceOf(r);
  if (p == null) return false;
  if (b === "over_20k") return p > 20000;
  return p <= BUDGET_MAX[b];
}

export function rankRobots(list: Robot[], a: Answers): Robot[] {
  const needs = needsFor(a);
  return [...list].sort((x, y) => {
    const r1 = Number(inRange(y, a.budget)) - Number(inRange(x, a.budget));
    if (r1) return r1;
    const r2 = Number(!!y.shipped) - Number(!!x.shipped);
    if (r2) return r2;
    const r3 = proofScore(y, needs) - proofScore(x, needs);
    if (r3) return r3;
    const r4 = (GRIP_RANK[y.hands] ?? 0) - (GRIP_RANK[x.hands] ?? 0);
    if (r4) return r4;
    return (priceOf(x) ?? Infinity) - (priceOf(y) ?? Infinity);
  });
}

export interface VerdictResult {
  verdict: Verdict;
  headline: string;
  reason: string;
  pick: Robot | null;
  availableNow: Robot | null;
  worthWaiting: Robot | null;
  needs: Need[];
  lastChecked: string;
}

export function familyRobots(rules: RobotRules): Robot[] {
  return rules.robots.filter((r) => r.soldToFamilies && r.shipsToUs !== "no" && priceOf(r) != null);
}

export function getVerdict(a: Answers, rules: RobotRules = builtInRules): VerdictResult {
  const needs = needsFor(a);
  const family = familyRobots(rules);
  const max = BUDGET_MAX[a.budget];
  const fits = family.filter((r) => (priceOf(r) ?? Infinity) <= max);
  const base = { needs, lastChecked: rules.lastChecked };

  if (fits.length === 0) {
    const cheapest = [...family].sort((x, y) => (priceOf(x) ?? 0) - (priceOf(y) ?? 0))[0] ?? null;
    return {
      ...base,
      verdict: "avoid",
      headline: "Avoid for now",
      reason: "No robot sold to families fits this budget. Keep your money — nothing here is worth stretching for yet.",
      pick: cheapest,
      availableNow: null,
      worthWaiting: null,
    };
  }

  const proven = rankRobots(
    fits.filter((r) => r.shipped && needs.every((n) => proofOf(r, n) === "homes")),
    a,
  );
  if (proven.length > 0) {
    return {
      ...base,
      verdict: "buy",
      headline: "Buy",
      reason: `${proven[0].name} has been shown picking up ${needs.map((n) => NEED_LABEL[n]).join(", ")} in real homes, and it fits your budget.`,
      pick: proven[0],
      availableNow: proven[0],
      worthWaiting: null,
    };
  }

  const ranked = rankRobots(fits, a);
  const availableNow = rankRobots(fits.filter((r) => r.shipped), a)[0] ?? null;
  const nowScore = availableNow ? proofScore(availableNow, needs) : -1;
  const nowGrip = availableNow ? (GRIP_RANK[availableNow.hands] ?? 0) : -1;
  const worthWaiting =
    rankRobots(
      fits.filter(
        (r) =>
          !r.shipped &&
          (proofScore(r, needs) > nowScore || (GRIP_RANK[r.hands] ?? 0) > nowGrip),
      ),
      a,
    )[0] ?? null;

  return {
    ...base,
    verdict: "wait",
    headline: "Wait",
    reason:
      "No robot has been shown picking up these toys in a real customer's home yet. Some do it in company demos, which isn't the same as your living room at 9 pm.",
    pick: availableNow ?? ranked[0] ?? null,
    availableNow,
    worthWaiting,
  };
}

export function allAnswerCombos(): Answers[] {
  const out: Answers[] = [];
  for (const t of TOY_OPTIONS)
    for (const f of FLOOR_OPTIONS)
      for (const s of SURFACE_OPTIONS)
        for (const b of BUDGET_OPTIONS) out.push({ toys: t.value, floors: f.value, surface: s.value, budget: b.value });
  return out;
}

export function statusLabel(r: Robot): string {
  if (r.soldToFamilies) return r.shipped ? "Shipping now" : "Preorder";
  const m: Record<string, string> = {
    "shipping-now": "Shipping now",
    preorder: "Preorder",
    waitlist: "Waitlist",
    announced: "Announced",
    "b2b-only": "Businesses only",
    "research-only": "Research only",
    discontinued: "Discontinued",
  };
  return m[r.status] ?? r.status;
}

export function fmtUsd(n: number | null | undefined) {
  if (n == null) return "—";
  return n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}

/** Human price line: never invent a delivered total when shipping is unknown. */
export function priceLine(r: Robot): string {
  if (r.deliveredUsd != null) return `${fmtUsd(r.deliveredUsd)} delivered (estimate)`;
  if (r.listPriceUsd != null) return `${fmtUsd(r.listPriceUsd)} list price plus shipping (not published)`;
  return "Price not published";
}

export function priceHistoryLine(r: Robot): string | null {
  const h = r.priceHistory;
  if (!h || h.length === 0) return null;
  const last = h[h.length - 1];
  let since = last;
  for (let i = h.length - 1; i >= 0; i--) {
    if (h[i].usd === last.usd) since = h[i];
    else break;
  }
  const d = new Date(`${since.date}-01T00:00:00Z`);
  return `Unchanged since ${d.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}`;
}

export function labelFor<T extends string>(opts: { value: T; label: string }[], v: string) {
  return opts.find((o) => o.value === v)?.label ?? v;
}

export interface StoredAnswer {
  toy_types: string;
  floors: string;
  floor_surface: string;
  budget: string;
  verdict: string;
  robot_picked: string | null;
  robot_name: string | null;
  robot_price_usd: number | null;
  robot_status: string | null;
  created_at: string;
}

/** What changed between a saved answer and today's data. */
export function changesSince(prev: StoredAnswer, rules: RobotRules = builtInRules): string[] {
  const now = getVerdict(
    { toys: prev.toy_types as ToyChoice, floors: prev.floors as Floors, surface: prev.floor_surface as Surface, budget: prev.budget as Budget },
    rules,
  );
  const out: string[] = [];
  if (now.verdict !== prev.verdict) out.push(`Your verdict changed from ${prev.verdict.toUpperCase()} to ${now.verdict.toUpperCase()}.`);
  const robot = prev.robot_picked ? rules.robots.find((r) => r.slug === prev.robot_picked) : null;
  if (robot) {
    const p = priceOf(robot);
    if (prev.robot_price_usd != null && p != null && Number(prev.robot_price_usd) !== p)
      out.push(`${robot.name} price went from ${fmtUsd(Number(prev.robot_price_usd))} to ${fmtUsd(p)}.`);
    const s = statusLabel(robot);
    if (prev.robot_status && prev.robot_status !== s) out.push(`${robot.name} is now "${s}" (was "${prev.robot_status}").`);
  }
  if (now.pick && prev.robot_picked && now.pick.slug !== prev.robot_picked) out.push(`Our top pick for you is now ${now.pick.name}.`);
  return out;
}
