import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CalendarCheck } from "lucide-react";
import { BookingForm } from "@/components/site/BookingDialog";

export const Route = createFileRoute("/book-visit")({
  head: () => ({
    meta: [
      { title: "Book a home robot visit | Chore Match" },
      { name: "description", content: "Book a home visit: a robot demo, setup, toy-pickup training, maintenance or repair — pick a date and time." },
      { property: "og:title", content: "Book a visit | Chore Match" },
      { property: "og:description", content: "Pick a date and time for a robot demo, setup, training or repair at home." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BookVisitPage,
});

function BookVisitPage() {
  const [key, setKey] = useState(0);
  return (
    <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:px-8 lg:grid-cols-[0.9fr_1.1fr]">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary">Book a visit</p>
        <h1 className="mt-3 text-3xl font-semibold md:text-5xl">We'll come to your home.</h1>
        <p className="mt-4 text-sm font-medium">One clear price, quoted before we come. Visits from $250. We serve Los Angeles and 25 miles around.</p>
        <p className="mt-4 text-muted-foreground">
          See a robot in your own living room, get it set up, teach it to pick up toys, or have it checked and repaired. Pick a time that suits you.
        </p>
        <div className="mt-8 rounded-2xl border border-border bg-surface p-5 text-sm">
          <CalendarCheck className="size-5 text-primary" />
          <p className="mt-3 font-semibold">What happens next</p>
          <p className="mt-1 text-muted-foreground">Your request is saved as Pending. Our team confirms the time with you by phone or email.</p>
        </div>
      </div>
      <div className="rounded-3xl border border-border bg-card p-5 shadow-card md:p-7">
        <BookingForm key={key} inline onDone={() => setKey((k) => k + 1)} />
      </div>
    </div>
  );
}
