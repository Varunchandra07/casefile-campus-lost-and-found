"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown, FilePlus2, Moon, Search, Sun } from "lucide-react";
import type { User } from "firebase/auth";
import { getFirebaseAuth } from "@/lib/firebase";
import { NotificationBell } from "@/components/notification-bell";
import { AuthDialog } from "@/components/auth-dialog";

const navItems = [
  { label: "Overview", href: "/" },
  { label: "My files", href: "/cases" },
];
type ThemeMode = "light" | "dark";

export function SiteHeader() {
  const [user, setUser] = useState<User | null>(null);
  const [authMessage, setAuthMessage] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>("light");

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem("casefile-theme");
      if (savedTheme === "light" || savedTheme === "dark") setTheme(savedTheme);
    } catch {
      // The default light theme remains available without browser storage.
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    return auth.onAuthStateChanged(setUser);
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
    } else setAuthOpen(true);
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
          <Link className="nav-link" href={item.href} key={item.href}>
            {item.label}
          </Link>
        ))}
        <Link className="nav-link nav-desk" href="/desk">
          Desk status
        </Link>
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
          aria-label={user ? "Sign out" : "Sign in with a college account"}
          onClick={() => void handleAccount()}
        >
          <span className="avatar">
            {user?.displayName
              ?.split(" ")
              .map((part) => part[0])
              .join("")
              .slice(0, 2) ?? "DM"}
          </span>
          <span className="profile-name">
            {user?.displayName ?? "Demo member"}
          </span>
          <ChevronDown size={15} />
        </button>
      </div>
      {authMessage && (
        <span className="auth-message" role="status">
          {authMessage}
        </span>
      )}
      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} />}
    </header>
  );
}
