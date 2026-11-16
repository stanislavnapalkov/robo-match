import { expect, it } from "vitest";
import { isForgottenAnswer } from "./forgotten-answer";

it("forgets the previous answer and summary through the time of confirmation", () => {
  expect(isForgottenAnswer("2026-11-15T12:00:00Z", "2026-11-16T02:05:00Z")).toBe(true);
  expect(isForgottenAnswer("2026-11-16T02:05:00Z", "2026-11-16T02:05:00Z")).toBe(true);
});

it("allows a newly saved answer to return after forgetting the old one", () => {
  expect(isForgottenAnswer("2026-11-16T02:06:00Z", "2026-11-16T02:05:00Z")).toBe(false);
});

it("keeps normal account restoration when no answer was forgotten", () => {
  expect(isForgottenAnswer("2026-11-15T12:00:00Z", null)).toBe(false);
});