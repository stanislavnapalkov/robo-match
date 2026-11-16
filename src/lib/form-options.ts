export const SERVICE_OPTIONS = [
  { value: "home_demo", label: "Home demo visit" },
  { value: "setup", label: "Robot setup & first run" },
  { value: "toy_training", label: "Toy pickup training session" },
  { value: "maintenance", label: "Maintenance check" },
  { value: "repair", label: "Repair visit" },
  { value: "programming_help", label: "Programming help" },
] as const;
export type ServiceValue = (typeof SERVICE_OPTIONS)[number]["value"];

export const TIME_SLOTS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00"];

/** Display helper: "09:00" -> "9:00 AM". Saved values stay as they are. */
export function fmtTime12(t: string) {
  const [h, m] = t.split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${ampm}`;
}

export const BOOKING_STATUSES = [
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export const GOAL_OPTIONS = [
  { value: "toy_pickup", label: "Pick up toys into a basket" },
  { value: "tidy_zone", label: "Tidy one area (playroom, living room)" },
  { value: "schedule", label: "Run on a schedule (e.g. after bedtime)" },
  { value: "first_setup", label: "Help with first setup" },
  { value: "other", label: "Something else" },
] as const;

export const EXPERIENCE_OPTIONS = [
  { value: "none", label: "Never programmed anything" },
  { value: "some", label: "A little (apps, simple scripts)" },
  { value: "developer", label: "I'm a developer" },
] as const;

export const HELP_STATUSES = [
  { value: "new", label: "New" },
  { value: "in_progress", label: "In progress" },
  { value: "answered", label: "Answered" },
  { value: "closed", label: "Closed" },
] as const;

export const GIFT_AMOUNTS = [25, 50, 100] as const;

export const GIFT_STATUSES = [
  { value: "awaiting_payment", label: "Awaiting payment" },
  { value: "paid", label: "Paid" },
  { value: "sent", label: "Code sent" },
  { value: "cancelled", label: "Cancelled" },
] as const;

export function optionLabel(opts: readonly { value: string; label: string }[], v: string) {
  return opts.find((o) => o.value === v)?.label ?? v;
}

export function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
