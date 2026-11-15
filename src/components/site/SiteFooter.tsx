import { Link } from "@tanstack/react-router";
import { Bot } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr] md:px-8">
        <div>
          <Link to="/" className="flex items-center gap-2 font-display text-lg font-semibold">
            <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"><Bot className="size-4" /></span>
            Chore Match
          </Link>
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">
            Honest answers about home robots and your kids' toys. No affiliate links, no paid listings. Buy only with real-home proof.
          </p>
        </div>
        <nav className="grid gap-2 text-sm" aria-label="Footer">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Explore</span>
          <Link to="/" hash="match" className="hover:text-primary">Get my answer</Link>
          <Link to="/robots" className="hover:text-primary">Robot list</Link>
          <Link to="/answers" className="hover:text-primary">Answers</Link>
          <Link to="/programming-help" className="hover:text-primary">Programming help</Link>
        </nav>
        <nav className="grid gap-2 text-sm" aria-label="Account">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Account</span>
          <Link to="/login" className="hover:text-primary">Sign in</Link>
          <Link to="/signup" className="hover:text-primary">Sign up</Link>
          <Link to="/login" search={{ redirect: "/admin" }} className="hover:text-primary">Admin login</Link>
        </nav>
      </div>
      <div className="border-t border-border">
        <p className="mx-auto max-w-6xl px-5 py-5 text-xs text-muted-foreground md:px-8">
          © {new Date().getFullYear()} Chore Match. Prices are estimates, checked by hand. We report only what is documented.
        </p>
      </div>
    </footer>
  );
}
