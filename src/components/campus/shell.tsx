import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X, House, Instagram, Mail, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/features/account";
import { BRAND_NAME, BRAND_TAGLINE, BRAND_WORDMARK } from "@/lib/brand";

function applyTheme(theme: "light" | "dark") {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.style.colorScheme = theme;
  localStorage.setItem("cc-theme", theme);
}

function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("cc-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const next = stored === "dark" || stored === "light" ? stored : prefersDark ? "dark" : "light";
    setTheme(next);
    setMounted(true);
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
  }

  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={toggle}
      className="text-muted-foreground hover:text-foreground"
    >
      {mounted && theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </Button>
  );
}

export function Logo() {
  return (
    <Link to="/" className="wordmark" aria-label="Home">
      <span className="logo-symbol" aria-hidden="true">
        <House size={21} strokeWidth={2} />
      </span>
      {BRAND_WORDMARK[0]}
      <span className="wordmark-light">{BRAND_WORDMARK[1]}</span>
      <span className="logo-dot" aria-hidden="true">
        .
      </span>
    </Link>
  );
}

const navItems = [
  { to: "/", label: "Home" },
  { to: "/explore", label: "Explore stays" },
  { to: "/concierge", label: "Plan my move" },
  { to: "/roommates", label: "Find roommates" },
  { to: "/how-it-works", label: "How it works" },
  { to: "/about", label: "About us" },
] as const;

export function Header() {
  const [open, setOpen] = useState(false);
  const { user } = useAccount();
  const location = useLocation();
  const isActive = (to: string) => location.pathname === to;
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Logo />
        <nav className={open ? "main-nav mobile-open" : "main-nav"} aria-label="Primary">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={isActive(item.to) ? "active" : ""}
              aria-current={isActive(item.to) ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <ThemeToggle />
          <Button variant="ghost" asChild className="hidden sm:inline-flex">
            <Link to={user ? "/dashboard" : "/auth"}>{user ? "My space" : "Log in"}</Link>
          </Button>
          <Button asChild className="get-started hidden sm:inline-flex">
            <Link to={user ? "/dashboard" : "/auth"}>
              {user ? "Dashboard" : "Get started"}
              <ArrowUpRight />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="mobile-menu"
            aria-label={open ? "Close navigation" : "Open navigation"}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
      {open && (
        <div id="mobile-nav" className="sm:hidden border-t border-border bg-background">
          <div className="container py-4 flex flex-col gap-3">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={
                  isActive(item.to)
                    ? "py-1 text-sm font-semibold text-[var(--primary)] underline decoration-[var(--primary)] decoration-2 underline-offset-4"
                    : "py-1 text-sm font-semibold text-muted-foreground hover:text-foreground"
                }
                aria-current={isActive(item.to) ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                {item.label}
              </Link>
            ))}
            <Link
              to={user ? "/dashboard" : "/auth"}
              className="text-sm font-semibold text-muted-foreground hover:text-foreground py-1"
              onClick={() => setOpen(false)}
            >
              {user ? "My space" : "Log in / Get started"}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-top">
        <div>
          <Logo />
          <p>
            {BRAND_TAGLINE}
            <br />A better beginning, together.
          </p>
        </div>
        <div>
          <span className="eyebrow">DISCOVER</span>
          <Link to="/explore">Student accommodation</Link>
          <Link to="/concierge">Move Concierge</Link>
          <Link to="/roommates">Find a roommate</Link>
          <Link to="/dashboard">Share a room</Link>
        </div>
        <div>
          <span className="eyebrow">{BRAND_NAME.toUpperCase()}</span>
          <Link to="/about">Our story</Link>
          <Link to="/how-it-works">How it works</Link>
          <Link to="/auth">For property owners</Link>
        </div>
        <div>
          <span className="eyebrow">LET'S CONNECT</span>
          <a href="https://www.instagram.com" target="_blank" rel="noreferrer noopener">
            <Instagram size={16} />
            Our community
          </a>
          <a href="mailto:hello@campnest.local">
            <Mail size={16} />
            Get in touch
          </a>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>
          © {new Date().getFullYear()} {BRAND_NAME}
        </span>
        <span>Made for your next chapter.</span>
        <Link to="/privacy">Privacy &amp; safety</Link>
      </div>
    </footer>
  );
}
