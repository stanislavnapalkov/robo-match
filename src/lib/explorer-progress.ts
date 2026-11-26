export type ExplorerStage = 1 | 2 | 3;

/** A local calendar day, so the return reward follows the visitor's own day. */
export function localDay(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Level 1: the real example is visible. Level 2: a personal verdict was shown.
 * Level 3: the visitor returns on a later local day for a fresh check.
 */
export function getExplorerStage(firstVerdictDay: string | null, today: string, hasVerdict: boolean): ExplorerStage {
  if (firstVerdictDay) return firstVerdictDay < today ? 3 : 2;
  return hasVerdict ? 2 : 1;
}
