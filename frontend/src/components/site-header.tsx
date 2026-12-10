"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  FilePlus2,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react";
import type { User } from "firebase/auth";
import {
  clearDemoPersona,
  DEMO_PERSONAS,
  getDemoPersona,
  getFirebaseAuth,
  subscribeToDemoPersona,
  type DemoPersonaKey,
} from "@/lib/firebase";
import { NotificationBell } from "@/components/notification-bell";

const navItems = [
  { label: "Overview", href: "/" },
  { label: "Browse board", href: "/browse" },
  { label: "Report found", href: "/report/found" },
  { label: "My files", href: "/cases" },
  { label: "Desk", href: "/desk" },
];
type ThemeMode = "light" | "dark";

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [demoPersona, setDemoPersona] = useState<DemoPersonaKey | null>(null);
  const [authMessage, setAuthMessage] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>("light");

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem("casefile-theme");
      // Theme preference is browser storage and is unavailable during SSR.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);
    } catch {
      // The default light theme remains available without browser storage.
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const syncDemoPersona = () => setDemoPersona(getDemoPersona());
    syncDemoPersona();
    return subscribeToDemoPersona(syncDemoPersona);
  }, []);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    return auth.onAuthStateChanged((nextUser) => {
      if (nextUser) clearDemoPersona();
      setUser(nextUser);
    });
  }, []);

  async function handleAccount() {
    setAuthMessage("");
    const auth = getFirebaseAuth();
    if (auth?.currentUser) {
      try {
        await auth.signOut();
      } catch {
        setAuthMessage("Sign-out is temporarily unavailable. Try again.");
      }
    } else if (demoPersona) {
      clearDemoPersona();
    } else router.push("/login");
  }

  function toggleTheme() {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
    try {
      window.localStorage.setItem("casefile-theme", nextTheme);
    } catch {
      // The current page still switches themes when storage is unavailable.
    }
  }

  return (
    <header className="site-header">
      <Link href="/" className="brand-lockup" aria-label="CaseFile home">
        <span className="brand-mark">
          <Search size={18} strokeWidth={2.3} />
        </span>
        <span className="brand-name">
          casefile<span>.</span>
        </span>
      </Link>
      <nav className="main-nav" aria-label="Main navigation">
        {navItems.map((item) => (
          <Link
            className={`nav-link ${pathname === item.href ? "is-current" : ""}`}
            href={item.href}
            key={item.href}
            aria-current={pathname === item.href ? "page" : undefined}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="header-actions">
        <NotificationBell />
        <button
          type="button"
          className="icon-button theme-toggle"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        >
          {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
        </button>
        <Link href="/report/lost" className="button button-dark header-report">
          <FilePlus2 size={16} /> <span>New report</span>
        </Link>
        <button
          className="profile-chip"
          aria-label={
            user || demoPersona ? "Sign out" : "Sign in with a college account"
          }
          onClick={() => void handleAccount()}
        >
          <span className="avatar">
            {user?.displayName
              ?.split(" ")
              .map((part) => part[0])
              .join("")
              .slice(0, 2) ??
              (demoPersona
                ? DEMO_PERSONAS[demoPersona].name
                    .split(" ")
                    .map((part) => part[0])
                    .join("")
                    .slice(0, 2)
                : "DM")}
          </span>
          <span className="profile-name">
            {user?.displayName ??
              (demoPersona
                ? `${DEMO_PERSONAS[demoPersona].name} · Demo`
                : "Sign in")}
          </span>
          <ChevronDown size={15} />
        </button>
        <button
          type="button"
          className="mobile-menu-toggle"
          aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen((value) => !value)}
        >
          {mobileOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>
      {mobileOpen && (
        <nav className="mobile-nav-panel" aria-label="Mobile navigation">
          {navItems.map((item) => (
            <Link
              href={item.href}
              key={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={pathname === item.href ? "is-current" : ""}
              onClick={() => setMobileOpen(false)}
            >
              {item.label}
            </Link>
          ))}
          <Link href="/report/lost" onClick={() => setMobileOpen(false)}>
            Report lost
          </Link>
          {!user && !demoPersona && (
            <Link href="/login" onClick={() => setMobileOpen(false)}>
              Sign in
            </Link>
          )}
        </nav>
      )}
      {authMessage && (
        <span className="auth-message" role="status">
          {authMessage}
        </span>
      )}
    </header>
  );
}
