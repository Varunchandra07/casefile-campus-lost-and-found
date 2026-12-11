"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowLeft,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { AuthDialog } from "@/components/auth-dialog";
import { HeroScene } from "@/components/hero-scene";
import { SiteHeader } from "@/components/site-header";
import { COLLEGE_EMAIL_DOMAIN } from "@/lib/firebase";

export default function LoginPage() {
  const router = useRouter();
  const handleAuthSuccess = useCallback(() => router.push("/cases"), [router]);

  return (
    <div className="login-shell">
      <SiteHeader />
      <main className="login-page">
        <section className="login-story" aria-labelledby="login-title">
          <Link href="/" className="login-back-link">
            <ArrowLeft size={15} /> Back to CaseFile
          </Link>
          <div className="login-story-copy">
            <span className="login-kicker">
              <i /> THE CAMPUS DETECTIVE DESK
            </span>
            <h1 id="login-title">
              A little closer
              <br />
              to <em>finding it.</em>
            </h1>
            <p>
              Sign in to follow your case, answer private verification
              questions, and bring the missing piece home.
            </p>
            <div className="login-proof-row">
              <span>
                <ShieldCheck size={17} />
                <b>Private by design</b>
              </span>
              <span>
                <LockKeyhole size={16} />
                <b>College email verified</b>
              </span>
            </div>
          </div>
          <div className="login-scene-wrap">
            <HeroScene />
          </div>
          <Link href="/browse" className="login-browse-link">
            Take a look at the public board <ArrowDownRight size={15} />
          </Link>
        </section>
        <section
          className="login-form-column"
          aria-label="Secure campus sign in"
        >
          <div className="login-glass-halo" aria-hidden="true" />
          <AuthDialog inline onSuccess={handleAuthSuccess} />
          <p className="login-support-note">
            Joining your campus is free. You only need your verified{" "}
            <b>@{COLLEGE_EMAIL_DOMAIN}</b> address.
          </p>
        </section>
      </main>
    </div>
  );
}
