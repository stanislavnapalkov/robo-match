import { describe, it, expect } from "vitest";
import { allAnswerCombos, getVerdict, builtInRules, needsFor, priceLine, type RobotRules } from "./verdict";

describe("verdict rules", () => {
  it("covers exactly 90 answer combinations", () => {
    expect(allAnswerCombos()).toHaveLength(90);
  });

  it("never says Buy without real-home proof for every need", () => {
    for (const a of allAnswerCombos()) {
      const v = getVerdict(a);
      if (v.verdict === "buy") {
        for (const n of needsFor(a)) expect(v.pick?.proof?.[n]).toBe("homes");
      }
    }
  });

  it("with today's data no combination is Buy (no robot has real-home proof)", () => {
    expect(allAnswerCombos().filter((a) => getVerdict(a).verdict === "buy")).toHaveLength(0);
  });

  it("every combination gets a verdict", () => {
    for (const a of allAnswerCombos()) expect(["buy", "wait", "avoid"]).toContain(getVerdict(a).verdict);
  });

  it("Up to $5,000 for Lego on one hard floor is Wait, with Nori A3 available now", () => {
    const v = getVerdict({ toys: "lego", floors: "one", surface: "hard", budget: "up_to_5k" });
    expect(v.verdict).toBe("wait");
    expect(v.availableNow?.slug).toBe("nori-robotics-nori-a3");
  });

  it("Avoid when no family robot fits the budget", () => {
    const rules: RobotRules = {
      lastChecked: "2026-11-15",
      robots: builtInRules.robots.map((r) => (r.soldToFamilies ? { ...r, deliveredUsd: 9000, listPriceUsd: 9000 } : r)),
    };
    expect(getVerdict({ toys: "blocks", floors: "one", surface: "hard", budget: "up_to_5k" }, rules).verdict).toBe("avoid");
  });

  it("Buy when a shipped, in-budget robot has home proof for every need", () => {
    const rules: RobotRules = {
      lastChecked: "2026-11-15",
      robots: builtInRules.robots.map((r) =>
        r.slug === "nori-robotics-nori-a3"
          ? { ...r, proof: { lego: "homes", blocks: "homes", cars: "homes", plush: "homes", stairs: "homes", carpet: "homes" } }
          : r,
      ),
    };
    const v = getVerdict({ toys: "mix", floors: "upstairs", surface: "both", budget: "up_to_5k" }, rules);
    expect(v.verdict).toBe("buy");
    expect(v.pick?.slug).toBe("nori-robotics-nori-a3");
  });

  it("shows the delivered estimate from the latest robot list (Flourish 1)", () => {
    const f = builtInRules.robots.find((r) => r.slug === "flourish-1")!;
    expect(priceLine(f)).toBe("$4,377 delivered (estimate)");
  });

  it("does not invent a delivered total when shipping isn't published", () => {
    expect(priceLine({ ...builtInRules.robots[0], deliveredUsd: null, listPriceUsd: 3555 })).toBe("$3,555 list price plus shipping (not published)");
  });

  it("counts exactly 4 household-help robots sold to families in the latest list", () => {
    expect(builtInRules.robots.filter((r) => r.soldToFamilies).map((r) => r.slug).sort()).toEqual(
      ["1x-neo", "flourish-1", "nori-robotics-nori-a3", "weave-isaac-1"],
    );
  });
});
