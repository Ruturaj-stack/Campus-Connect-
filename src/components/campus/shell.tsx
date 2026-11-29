import { useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { ArrowUpRight, Menu, X, House, Instagram, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/features/account";
export function Logo() {
  return (
    <Link to="/" className="wordmark">
      <span className="logo-symbol">
        <House size={23} strokeWidth={1.7} />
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
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Logo />
        <nav className={open ? "main-nav mobile-open" : "main-nav"}>
          <Link
            to="/explore"
            className={location.pathname === "/explore" ? "active" : ""}
            onClick={() => setOpen(false)}
          >
            Explore stays
          </Link>
          <Link to="/roommates" onClick={() => setOpen(false)}>
            Find roommates
          </Link>
          <Link to="/how-it-works" onClick={() => setOpen(false)}>
            How it works
          </Link>
          <Link to="/about" onClick={() => setOpen(false)}>
            About us
          </Link>
        </nav>
        <div className="header-actions">
          <Button variant="ghost" asChild>
            <Link to={user ? "/dashboard" : "/auth"}>{user ? "My space" : "Log in"}</Link>
          </Button>
          <Button asChild className="get-started">
            <Link to={user ? "/dashboard" : "/auth"}>
              Get started
              <ArrowUpRight />
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="mobile-menu"
            aria-label={open ? "Close navigation" : "Open navigation"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>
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
            Find your space. Find your people.
            <br />A better beginning, together.
          </p>
        </div>
        <div>
          <span className="eyebrow">DISCOVER</span>
          <Link to="/explore">Student accommodation</Link>
          <Link to="/roommates">Find a roommate</Link>
          <Link to="/dashboard">Share a room</Link>
        </div>
        <div>
          <span className="eyebrow">CAMPUSCONNECT</span>
          <Link to="/about">Our story</Link>
          <Link to="/how-it-works">How it works</Link>
          <Link to="/auth">For property owners</Link>
        </div>
        <div>
          <span className="eyebrow">LET’S CONNECT</span>
          <Link to="/about">
            <Instagram size={16} />
            Our community
          </Link>
          <Link to="/about">
            <Mail size={16} />
            Get in touch
          </Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} CampusConnect</span>
        <span>Made for your next chapter.</span>
        <Link to="/privacy">Privacy & safety</Link>
      </div>
    </footer>
  );
}
