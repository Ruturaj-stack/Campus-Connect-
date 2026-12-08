import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Menu,
  X,
  House,
  Instagram,
  Mail,
  Github,
  Compass,
  Heart,
  LogIn,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/features/theme";
import { useAccount } from "@/features/account";
import { cn } from "@/lib/utils";

const primaryNav = [
  { to: "/explore", label: "Rooms" },
  { to: "/roommates", label: "Roommates" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/about", label: "Safety guide" },
] as const;

export function Logo() {
  return (
    <Link to="/" className="wordmark" aria-label="CampusConnect home">
      <span className="logo-symbol" aria-hidden="true">
        <House size={20} strokeWidth={1.6} />
      </span>
      campus<span className="wordmark-light">connect</span>
      <span className="logo-dot">.</span>
    </Link>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const { user } = useAccount();
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-[12px] focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-foreground focus:ring-2 focus:ring-ring"
      >
        Skip to content
      </a>
      <header className="site-header">
        <div className="container header-inner">
          <Logo />
          <nav className="main-nav" aria-label="Primary">
            {primaryNav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={location.pathname.startsWith(item.to) ? "active" : ""}
                aria-current={location.pathname.startsWith(item.to) ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <ThemeToggle className="hidden sm:inline-flex" />
            {user ? (
              <Button variant="ghost" asChild className="hidden md:inline-flex">
                <Link to="/dashboard">
                  <Heart className="h-4 w-4" />
                  My space
                </Link>
              </Button>
            ) : (
              <Button variant="ghost" asChild className="hidden md:inline-flex">
                <Link to="/auth">
                  <LogIn className="h-4 w-4" />
                  Log in
                </Link>
              </Button>
            )}
            <Button asChild className="get-started">
              <Link to={user ? "/dashboard" : "/auth"}>
                {user ? "Dashboard" : "Sign up"}
                <ArrowUpRight />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="mobile-menu"
              aria-label={open ? "Close navigation" : "Open navigation"}
              aria-expanded={open}
              aria-controls="mobile-navigation"
              onClick={() => setOpen((value) => !value)}
            >
              {open ? <X /> : <Menu />}
            </Button>
          </div>
        </div>
        {open ? (
          <div id="mobile-navigation" className="mobile-nav" role="dialog" aria-label="Mobile menu">
            {primaryNav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={location.pathname.startsWith(item.to) ? "active" : ""}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex items-center justify-between gap-3 border-t border-border pt-3">
              <Link
                to={user ? "/dashboard" : "/auth"}
                onClick={() => setOpen(false)}
                className="text-sm font-bold text-foreground"
              >
                {user ? "My space" : "Log in / Sign up"}
              </Link>
              <ThemeToggle />
            </div>
          </div>
        ) : null}
      </header>
    </>
  );
}

const footerLinks = [
  {
    title: "Discover",
    links: [
      { to: "/explore", label: "Rooms near NMITD" },
      { to: "/roommates", label: "Find a roommate" },
      { to: "/dashboard", label: "List your place" },
    ],
  },
  {
    title: "CampusConnect",
    links: [
      { to: "/about", label: "Our story" },
      { to: "/how-it-works", label: "How it works" },
      { to: "/auth", label: "For owners" },
    ],
  },
] as const;

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-top">
        <div>
          <Logo />
          <p>
            Rooms and roommates near NMITD. <br />
            Broker-free, checked by students.
          </p>
          <div className="mt-4 flex items-center gap-2">
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noreferrer noopener"
              aria-label="CampusConnect on Instagram"
              className="grid h-9 w-9 place-items-center rounded-[10px] border border-border text-muted-foreground transition-colors hover:border-[var(--primary)] hover:text-foreground"
            >
              <Instagram className="h-4 w-4" />
            </a>
            <a
              href="mailto:hello@campusconnect.app"
              aria-label="Email CampusConnect"
              className="grid h-9 w-9 place-items-center rounded-[10px] border border-border text-muted-foreground transition-colors hover:border-[var(--primary)] hover:text-foreground"
            >
              <Mail className="h-4 w-4" />
            </a>
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer noopener"
              aria-label="CampusConnect on GitHub"
              className="grid h-9 w-9 place-items-center rounded-[10px] border border-border text-muted-foreground transition-colors hover:border-[var(--primary)] hover:text-foreground"
            >
              <Github className="h-4 w-4" />
            </a>
          </div>
        </div>
        {footerLinks.map((group) => (
          <div key={group.title}>
            <span className="eyebrow">{group.title}</span>
            {group.links.map((link) => (
              <Link key={link.label} to={link.to}>
                {link.label}
              </Link>
            ))}
          </div>
        ))}
        <div>
          <span className="eyebrow">Quick links</span>
          <Link to="/explore">
            <Compass size={16} />
            Browse rooms
          </Link>
          <Link to="/privacy">
            <Mail size={16} />
            Privacy &amp; safety
          </Link>
          <Link to="/auth">
            <ArrowUpRight size={16} />
            Create a free account
          </Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} CampusConnect</span>
        <span className="hidden sm:inline">Made near campus, for campus life.</span>
        <div className="flex items-center gap-4">
          <Link to="/privacy">Privacy</Link>
          <Link to="/about">Contact</Link>
          <Link to="/how-it-works" className={cn("inline-flex items-center gap-1")}>
            How it works
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </footer>
  );
}
