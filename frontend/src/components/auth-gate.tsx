"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, LockKeyhole, MailCheck, ShieldCheck } from "lucide-react";
import type { User } from "firebase/auth";
import { SiteHeader } from "@/components/site-header";
import {
  getDemoPersona,
  getFirebaseAuth,
  isCollegeEmail,
  isDemoModeAvailable,
  subscribeToDemoPersona,
  type DemoPersonaKey,
} from "@/lib/firebase";

export function AuthGate({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [demoPersona, setDemoPersona] = useState<DemoPersonaKey | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoAvailable, setDemoAvailable] = useState(false);

  useEffect(() => {
    const syncDemoPersona = () => setDemoPersona(getDemoPersona());
    syncDemoPersona();
    // Demo availability depends on Firebase initialized in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDemoAvailable(isDemoModeAvailable());
    const unsubscribeDemo = subscribeToDemoPersona(syncDemoPersona);
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return unsubscribeDemo;
    }
    const unsubscribeAuth = auth.onAuthStateChanged((nextUser) => {
      setUser(nextUser);
      setLoading(false);
    });
    return () => {
      unsubscribeDemo();
      unsubscribeAuth();
    };
  }, []);

  const verifiedMember = Boolean(
    user?.emailVerified && isCollegeEmail(user.email),
  );
  if (demoPersona || verifiedMember) return <>{children}</>;

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="auth-required-page">
        {loading ? (
          <section
            className="auth-required-card auth-required-loading"
            aria-busy="true"
          >
            <i />
            <b />
            <span />
            <span />
          </section>
        ) : (
          <section
            className="auth-required-card"
            aria-labelledby="auth-required-title"
          >
            <span className="auth-required-mark">
              {user?.phoneNumber ? (
                <MailCheck size={22} />
              ) : (
                <LockKeyhole size={22} />
              )}
            </span>
            <small className="auth-dialog-kicker">CAMPUS IDENTITY CHECK</small>
            <h1 id="auth-required-title">
              {user?.phoneNumber
                ? "One last step to open your desk."
                : "Your case files are private."}
            </h1>
            <p>
              {user?.phoneNumber
                ? `Your mobile is verified. Confirm a college email ending in @${process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAIN ?? "smru.in"} to prove campus membership and unlock the workspace.`
                : `Sign in with Google or verify your @${process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAIN ?? "smru.in"} email to report items, follow Leads, and manage a handover.`}
            </p>
            {demoAvailable && (
              <div className="auth-required-demo-note">
                <ShieldCheck size={15} /> Choose a demo persona from the home
                page to preview this workspace.
              </div>
            )}
            <div className="auth-required-actions">
              <Link href="/login" className="button button-dark">
                {user?.phoneNumber
                  ? "Finish student verification"
                  : "Sign in to continue"}
                <ArrowRight size={15} />
              </Link>
              <Link href="/browse" className="auth-required-secondary">
                View the public board
              </Link>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
