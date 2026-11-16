import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Bot, Menu, LogOut, User, ShieldCheck, ListChecks, CalendarCheck } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useIsAdmin } from "@/hooks/use-is-admin";
import { useBooking } from "@/components/site/BookingDialog";
import { signOutEverywhere } from "@/lib/sign-out";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const linkCls = "rounded-full px-3 py-2 text-sm font-medium text-muted-foreground transition hover:text-foreground";
const activeCls = "!text-foreground";

export function SiteHeader() {
  const { user, ready } = useAuth();
  const { isAdmin } = useIsAdmin();
  const booking = useBooking();
  const qc = useQueryClient();
  const nav = useNavigate();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  async function signOut() {
    setOpen(false);
    await signOutEverywhere(qc);
    nav({ to: "/", replace: true });
  }

  const links = (
    <>
      <Link to="/" hash="match" className={linkCls} onClick={() => setOpen(false)}>The tool</Link>
      <Link to="/robots" className={linkCls} activeProps={{ className: activeCls }} onClick={() => setOpen(false)}>Robots</Link>
      <Link to="/answers" className={linkCls} activeProps={{ className: activeCls }} onClick={() => setOpen(false)}>Answers</Link>
      <Link to="/book-visit" className={linkCls} activeProps={{ className: activeCls }} onClick={() => setOpen(false)}>Book a visit</Link>
      <Link to="/" hash="gift-cards" className={linkCls} onClick={() => setOpen(false)}>Gift cards</Link>
    </>
  );

  const initial = (user?.user_metadata?.full_name as string | undefined)?.[0] ?? user?.email?.[0] ?? "?";

  return (
    <header className={`sticky top-0 z-40 transition-colors ${scrolled ? "glass border-b border-border" : "border-b border-transparent"}`}>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5 md:px-8">
        <Link to="/" className="flex items-center gap-2 font-display text-base font-semibold">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"><Bot className="size-4" /></span>
          Chore Match
        </Link>
        <nav className="ml-6 hidden items-center lg:flex" aria-label="Main">{links}</nav>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={booking.open}
            className="hidden min-h-10 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold transition hover:border-primary hover:text-primary sm:inline-flex"
          >
            <CalendarCheck className="size-4" /> Book a visit
          </button>

          {ready && !user && (
            <div className="hidden items-center gap-1 md:flex">
              <Link to="/login" className={linkCls}>Sign in</Link>
              <Link to="/signup" className="inline-flex min-h-10 items-center rounded-full border border-border bg-surface px-4 text-sm font-semibold transition hover:border-primary hover:text-primary">Sign up</Link>
            </div>
          )}

          {ready && user && (
            <DropdownMenu>
              <DropdownMenuTrigger className="grid size-10 place-items-center rounded-full bg-accent font-display text-sm font-semibold uppercase text-accent-foreground ring-1 ring-primary/30" aria-label="Account menu">
                {initial}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild><Link to="/answers" search={{ tab: "mine" }}><ListChecks className="size-4" /> My submissions</Link></DropdownMenuItem>
                <DropdownMenuItem asChild><Link to="/account"><User className="size-4" /> Account</Link></DropdownMenuItem>
                {isAdmin && <DropdownMenuItem asChild><Link to="/admin"><ShieldCheck className="size-4" /> Admin dashboard</Link></DropdownMenuItem>}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={signOut}><LogOut className="size-4" /> Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="grid size-10 place-items-center rounded-full border border-border lg:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </SheetTrigger>
            <SheetContent side="right" className="w-[85vw] max-w-sm border-border bg-background">
              <SheetTitle className="font-display">Menu</SheetTitle>
              <nav className="mt-6 flex flex-col gap-1 [&>a]:min-h-11 [&>a]:flex [&>a]:items-center [&>a]:text-base" aria-label="Mobile">
                {links}
              </nav>
              <div className="mt-6 grid gap-2">
                <button onClick={() => { setOpen(false); booking.open(); }} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border bg-surface text-sm font-semibold transition hover:border-primary hover:text-primary">
                  <CalendarCheck className="size-4" /> Book a visit
                </button>
                {ready && !user && (
                  <div className="grid grid-cols-2 gap-2">
                    <Link to="/login" onClick={() => setOpen(false)} className="inline-flex min-h-12 items-center justify-center rounded-full border border-border text-sm font-semibold">Sign in</Link>
                    <Link to="/signup" onClick={() => setOpen(false)} className="inline-flex min-h-12 items-center justify-center rounded-full border border-border bg-surface text-sm font-semibold transition hover:border-primary hover:text-primary">Sign up</Link>
                  </div>
                )}
                {ready && user && (
                  <>
                    <Link to="/account" onClick={() => setOpen(false)} className="inline-flex min-h-12 items-center justify-center rounded-full border border-border text-sm font-semibold">Account</Link>
                    {isAdmin && <Link to="/admin" onClick={() => setOpen(false)} className="inline-flex min-h-12 items-center justify-center rounded-full border border-border text-sm font-semibold">Admin dashboard</Link>}
                    <button onClick={signOut} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border text-sm font-semibold"><LogOut className="size-4" /> Sign out</button>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
