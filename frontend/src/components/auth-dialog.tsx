"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, Mail, X } from "lucide-react";
import {
  COLLEGE_EMAIL_DOMAIN,
  sendCollegeEmailSignInLink,
  signInWithGoogle,
} from "@/lib/firebase";

export function AuthDialog({ onClose }: { onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleGoogleSignIn() {
    setBusy(true);
    setError("");
    try {
      await signInWithGoogle();
      onClose();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Google sign-in failed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleEmailLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await sendCollegeEmailSignInLink(email);
      setSentTo(email.trim().toLowerCase());
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "We couldn't send a sign-in link.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-dialog-backdrop">
      <section
        className="auth-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-dialog-title"
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <button
          type="button"
          className="auth-dialog-close"
          aria-label="Close sign-in"
          onClick={onClose}
        >
          <X size={17} />
        </button>
        <div className="auth-dialog-emblem">
          <Mail size={19} />
        </div>
        <span className="auth-dialog-kicker">CAMPUS IDENTITY CHECK</span>
        <h2 id="auth-dialog-title">Your campus desk, in your pocket.</h2>
        <p className="auth-dialog-lead">
          Sign in with Google or get a one-time sign-in link at your college
          email.
        </p>
        <button
          type="button"
          className="auth-google-button"
          onClick={() => void handleGoogleSignIn()}
          disabled={busy}
        >
          <span className="google-g">G</span>
          Continue with Google
          <ArrowRight size={15} />
        </button>
        <div className="auth-divider">
          <span />
          OR USE COLLEGE EMAIL
          <span />
        </div>
        {sentTo ? (
          <div className="auth-email-sent" role="status">
            <span>
              <Check size={17} />
            </span>
            <strong>Check your inbox</strong>
            <p>
              We sent a secure sign-in link to <b>{sentTo}</b>. Open it on this
              device to finish signing in.
            </p>
            <button
              type="button"
              onClick={() => {
                setSentTo("");
                setError("");
              }}
            >
              <ArrowLeft size={13} /> Use a different email
            </button>
          </div>
        ) : (
          <form
            className="auth-email-form"
            onSubmit={(event) => void handleEmailLink(event)}
          >
            <label htmlFor="college-email">College email</label>
            <input
              id="college-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={`you@${COLLEGE_EMAIL_DOMAIN}`}
              autoComplete="email"
              required
              disabled={busy}
            />
            <small>
              Only verified @{COLLEGE_EMAIL_DOMAIN} accounts can access Cases
              and Evidence.
            </small>
            <button
              type="submit"
              className="auth-email-submit"
              disabled={busy || !email.trim()}
            >
              {busy ? "Sending secure link..." : "Email me a sign-in link"}
              <ArrowRight size={15} />
            </button>
          </form>
        )}
        {error && (
          <p className="auth-dialog-error" role="alert">
            {error}
          </p>
        )}
        <p className="auth-dialog-footnote">
          The email link verifies your address and signs you in. No password
          required.
        </p>
      </section>
    </div>
  );
}
