"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, LoaderCircle, Mail } from "lucide-react";
import {
  COLLEGE_EMAIL_DOMAIN,
  completeCollegeEmailSignIn,
  getFirebaseAuth,
  isCollegeEmailSignInLink,
  rememberedCollegeEmail,
} from "@/lib/firebase";

export default function CompleteCollegeSignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [needsEmail, setNeedsEmail] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    "Checking your secure sign-in link...",
  );
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function complete(emailAddress: string) {
      setBusy(true);
      setError("");
      try {
        await completeCollegeEmailSignIn(emailAddress, window.location.href);
        window.history.replaceState({}, document.title, "/auth/complete");
        if (active) {
          setMessage("College email verified. Opening your CaseFile...");
          window.setTimeout(() => router.replace("/cases"), 900);
        }
      } catch (reason) {
        if (active) {
          setError(
            reason instanceof Error
              ? reason.message
              : "This sign-in link could not be used.",
          );
          setMessage("We couldn't finish signing you in.");
        }
      } finally {
        if (active) setBusy(false);
      }
    }

    if (!getFirebaseAuth()) {
      // This reads browser-only auth configuration after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setError("Firebase sign-in is not configured for this site.");
      setMessage("Sign-in is unavailable.");
    } else if (!isCollegeEmailSignInLink(window.location.href)) {
      setError("This link is not a valid college sign-in link.");
      setMessage("Sign-in link not recognized.");
    } else {
      const remembered = rememberedCollegeEmail();
      if (remembered) {
        setEmail(remembered);
        void complete(remembered);
      } else {
        // The link URL is browser state and only exists after hydration.
        setNeedsEmail(true);
        setMessage(
          "Confirm the college email address that received this link.",
        );
      }
    }
    return () => {
      active = false;
    };
  }, [router]);

  async function handleComplete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await completeCollegeEmailSignIn(email, window.location.href);
      window.history.replaceState({}, document.title, "/auth/complete");
      setMessage("College email verified. Opening your CaseFile...");
      window.setTimeout(() => router.replace("/cases"), 900);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "This sign-in link could not be used.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-complete-page">
      <section
        className="auth-complete-card"
        aria-labelledby="auth-complete-title"
      >
        <span
          className={`auth-complete-icon ${message.startsWith("College email verified") ? "verified" : ""}`}
        >
          {message.startsWith("College email verified") ? (
            <Check size={23} />
          ) : busy ? (
            <LoaderCircle size={23} />
          ) : (
            <Mail size={23} />
          )}
        </span>
        <small className="auth-dialog-kicker">CASEFILE COLLEGE ACCESS</small>
        <h1 id="auth-complete-title">Confirm your email</h1>
        <p className="auth-complete-message" role="status">
          {message}
        </p>
        {needsEmail && (
          <form
            className="auth-email-form"
            onSubmit={(event) => void handleComplete(event)}
          >
            <label htmlFor="confirm-college-email">College email</label>
            <input
              id="confirm-college-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={`name@${COLLEGE_EMAIL_DOMAIN}`}
              autoComplete="email"
              required
              disabled={busy}
            />
            <small>Enter the same address that received the link.</small>
            <button
              type="submit"
              className="auth-email-submit"
              disabled={busy || !email.trim()}
            >
              {busy ? "Verifying..." : "Verify and continue"}
              <ArrowRight size={15} />
            </button>
          </form>
        )}
        {error && (
          <p className="auth-dialog-error" role="alert">
            {error}
          </p>
        )}
        <Link href="/" className="auth-complete-home">
          Return to CaseFile
        </Link>
      </section>
    </main>
  );
}
