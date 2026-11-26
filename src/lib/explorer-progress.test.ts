import { describe, expect, it } from "vitest";
import { getExplorerStage, localDay } from "./explorer-progress";

describe("fresh-check progress", () => {
  it("starts at level 1 when only the real example has been seen", () => {
    expect(getExplorerStage(null, "2026-11-26", false)).toBe(1);
  });

  it("reaches level 2 as soon as a personal verdict is visible", () => {
    expect(getExplorerStage(null, "2026-11-26", true)).toBe(2);
  });

  it("does not award the return level again on the same day", () => {
    expect(getExplorerStage("2026-11-26", "2026-11-26", true)).toBe(2);
  });

  it("awards the fresh-eyes level when returning on a later day", () => {
    expect(getExplorerStage("2026-11-25", "2026-11-26", true)).toBe(3);
  });

  it("uses the visitor's local calendar day", () => {
    expect(localDay(new Date(2026, 10, 26, 23, 59))).toBe("2026-11-26");
  });
});
