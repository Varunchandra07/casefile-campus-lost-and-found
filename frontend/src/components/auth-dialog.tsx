"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Mail,
  Phone,
  Sparkles,
  ShieldCheck,
  X,
} from "lucide-react";
import type { ConfirmationResult, RecaptchaVerifier } from "firebase/auth";
import {
  COLLEGE_EMAIL_DOMAIN,
  completeGoogleSignInRedirect,
  createPhoneRecaptchaVerifier,
  isDemoModeAvailable,
  isFirebaseConfigured,
  getFirebaseAuth,
  sendCollegeEmailSignInLink,
  sendPhoneVerificationCode,
  signInWithGoogle,
  setDemoPersona,
} from "@/lib/firebase";

function readableAuthError(reason: unknown, fallback: string): string {
  const code = (reason as { code?: string } | null)?.code;
  if (code === "auth/operation-not-allowed")
    return "This sign-in method is not enabled in Firebase Authentication yet.";
  if (code === "auth/unauthorized-domain")
    return "Add this website's domain to Firebase Authentication's authorized domains.";
  if (code === "auth/popup-blocked")
    return "The Google sign-in window was blocked. Allow the sign-in window and try again.";
  if (code === "auth/invalid-phone-number")
    return "Enter a valid international phone number with its + country code.";
  if (code === "auth/invalid-verification-code")
    return "That SMS code did not match. Check the message and try again.";
  if (code === "auth/code-expired")
    return "That SMS code expired. Request a new one.";
  if (code === "auth/too-many-requests")
    return "Too many attempts. Wait a little before trying again.";
  if (
    code === "auth/captcha-check-failed" ||
    code === "auth/invalid-app-credential"
  )
    return "The human check failed. Refresh the page and try again.";
  return reason instanceof Error ? reason.message : fallback;
}

export function AuthDialog({
  onClose,
  onSuccess,
  inline = false,
}: {
  onClose?: () => void;
  onSuccess?: () => void;
  inline?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [phone, setPhone] = useState("");
  const [smsCode, setSmsCode] = useState("");
  const [phoneConsent, setPhoneConsent] = useState(false);
  const [phoneVerified, setPhoneVerified] = useState("");
  const [smsSent, setSmsSent] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [firebaseConfigured, setFirebaseConfigured] = useState(false);
  const [demoAvailable, setDemoAvailable] = useState(false);
  const recaptchaContainer = useRef<HTMLDivElement>(null);
  const recaptchaVerifier = useRef<RecaptchaVerifier | null>(null);
  const phoneConfirmation = useRef<ConfirmationResult | null>(null);

  useEffect(() => {
    let active = true;
    const auth = getFirebaseAuth();
    // Provider readiness is read from the browser Firebase initialization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFirebaseConfigured(isFirebaseConfigured());
    setDemoAvailable(isDemoModeAvailable());
    const unsubscribeAuth = auth?.onAuthStateChanged((user) => {
      if (active && user?.phoneNumber && !user.email) {
        setMethod("phone");
        setPhone(user.phoneNumber);
        setPhoneVerified(user.phoneNumber);
      }
    });
    void completeGoogleSignInRedirect()
      .then((completed) => {
        if (active && completed) onSuccess?.();
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(
            readableAuthError(reason, "Google sign-in failed. Try again."),
          );
        }
      });
    return () => {
      active = false;
      unsubscribeAuth?.();
      recaptchaVerifier.current?.clear();
      recaptchaVerifier.current = null;
    };
  }, [onSuccess]);

  async function handleGoogleSignIn() {
    setBusy(true);
    setError("");
    try {
      await signInWithGoogle();
      onClose?.();
      onSuccess?.();
    } catch (reason) {
      setError(readableAuthError(reason, "Google sign-in failed. Try again."));
    } finally {
      setBusy(false);
    }
  }

  function handleDemoPreview() {
    setDemoPersona("owner");
    onClose?.();
    onSuccess?.();
  }

  async function handleEmailLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await sendCollegeEmailSignInLink(email);
      setSentTo(email.trim().toLowerCase());
    } catch (reason) {
      setError(readableAuthError(reason, "We couldn't send a sign-in link."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSendPhoneCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedPhone = phone.replace(/[\s()-]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setError(
        "Enter a valid international number, including its + country code.",
      );
      return;
    }
    if (!phoneConsent) {
      setError("Please confirm that we may send the one-time SMS code.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (!recaptchaContainer.current)
        throw new Error(
          "Phone verification could not start. Refresh and try again.",
        );
      recaptchaVerifier.current ??= createPhoneRecaptchaVerifier(
        recaptchaContainer.current,
      );
      phoneConfirmation.current = await sendPhoneVerificationCode(
        normalizedPhone,
        recaptchaVerifier.current,
      );
      setPhone(normalizedPhone);
      setSmsSent(true);
    } catch (reason) {
      recaptchaVerifier.current?.clear();
      recaptchaVerifier.current = null;
      setError(
        readableAuthError(reason, "We couldn't send your SMS code. Try again."),
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyPhoneCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!phoneConfirmation.current) {
      setError("Request a new SMS code to continue.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const credential = await phoneConfirmation.current.confirm(
        smsCode.trim(),
      );
      const confirmedNumber = credential.user.phoneNumber ?? phone;
      if (
        credential.user.email
          ?.toLowerCase()
          .endsWith(`@${COLLEGE_EMAIL_DOMAIN}`)
      ) {
        onSuccess?.();
      } else {
        setPhoneVerified(confirmedNumber);
      }
    } catch (reason) {
      setError(
        readableAuthError(
          reason,
          "That code could not be verified. Check it and try again.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={inline ? "auth-page-card" : "auth-dialog-backdrop"}>
      <section
        className={`auth-dialog${inline ? " auth-dialog-inline" : ""}`}
        role={inline ? undefined : "dialog"}
        aria-modal={inline ? undefined : true}
        aria-labelledby="auth-dialog-title"
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose?.();
        }}
      >
        {!inline && onClose && (
          <button
            type="button"
            className="auth-dialog-close"
            aria-label="Close sign-in"
            onClick={onClose}
          >
            <X size={17} />
          </button>
        )}
        <div className="auth-dialog-emblem">
          <Mail size={19} />
        </div>
        <span className="auth-dialog-kicker">CAMPUS IDENTITY CHECK</span>
        <h2 id="auth-dialog-title">Your campus desk, in your pocket.</h2>
        <p className="auth-dialog-lead">
          Create an account or sign in with Google, a verified college email, or
          a phone number.
        </p>
        {!firebaseConfigured && (
          <div className="auth-setup-note" role="status">
            <strong>Live sign-in needs Firebase setup</strong>
            <span>
              Add Firebase web app settings to the local environment or Netlify
              build settings, then publish a new build to enable Google, email,
              and SMS sign-in.
            </span>
          </div>
        )}
        {demoAvailable && (
          <button
            type="button"
            className="auth-demo-button"
            onClick={handleDemoPreview}
          >
            <Sparkles size={15} />
            Preview as Maya (demo)
            <ArrowRight size={15} />
          </button>
        )}
        <button
          type="button"
          className="auth-google-button"
          onClick={() => void handleGoogleSignIn()}
          disabled={busy || !firebaseConfigured}
        >
          <svg className="google-mark" viewBox="0 0 48 48" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M43.6 24.5c0-1.4-.1-2.7-.4-4H24v7.6h11c-.5 2.4-2 4.4-4.2 5.8l6.3 4.9c3.8-3.5 6.5-8.6 6.5-14.3Z"
            />
            <path
              fill="#34A853"
              d="M24 44c5.4 0 10-1.8 13.3-5.1L31 34c-1.8 1.2-4.1 2-7 2-5.4 0-10-3.6-11.7-8.5l-6.5 5C9.1 39 16 44 24 44Z"
            />
            <path
              fill="#FBBC05"
              d="M12.3 27.5c-.4-1.1-.6-2.3-.6-3.5s.2-2.4.6-3.5l-6.5-5C4.6 18.6 4 21.2 4 24s.6 5.4 1.8 8.5l6.5-5Z"
            />
            <path
              fill="#EA4335"
              d="M24 12c3 0 5.7 1 7.8 3.1l5.9-5.9C34 5.5 29.4 4 24 4 16 4 9.1 9 5.8 15.5l6.5 5C14 15.6 18.6 12 24 12Z"
            />
          </svg>
          Continue with Google
          <ArrowRight size={15} />
        </button>
        <div className="auth-divider">
          <span />
          CHOOSE A CAMPUS SIGN-IN
          <span />
        </div>
        <div
          className="auth-method-tabs"
          role="group"
          aria-label="Sign-in method"
        >
          <button
            type="button"
            aria-pressed={method === "email"}
            className={method === "email" ? "is-active" : ""}
            disabled={!firebaseConfigured}
            onClick={() => {
              setMethod("email");
              setError("");
            }}
          >
            <Mail size={14} /> College email
          </button>
          <button
            type="button"
            aria-pressed={method === "phone"}
            className={method === "phone" ? "is-active" : ""}
            disabled={!firebaseConfigured}
            onClick={() => {
              setMethod("phone");
              setError("");
            }}
          >
            <Phone size={14} /> Student mobile
          </button>
        </div>
        {sentTo ? (
          <div className="auth-email-sent" role="status">
            <span>
              <Check size={17} />
            </span>
            <strong>Check your inbox</strong>
            <p>
              We sent a secure sign-in link to <b>{sentTo}</b>.{" "}
              {phoneVerified
                ? "Open it on this same device to link your verified mobile and activate student access."
                : "Open it on this device to finish signing in."}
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
        ) : method === "email" ? (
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
              disabled={busy || !firebaseConfigured}
            />
            <small>
              Only verified @{COLLEGE_EMAIL_DOMAIN} accounts can access Cases
              and Evidence.
            </small>
            <button
              type="submit"
              className="auth-email-submit"
              disabled={busy || !firebaseConfigured || !email.trim()}
            >
              {busy
                ? "Sending verification link..."
                : "Email me a verification link"}
              <ArrowRight size={15} />
            </button>
          </form>
        ) : phoneVerified ? (
          <div className="phone-verified-panel">
            <span className="phone-verified-icon">
              <ShieldCheck size={18} />
            </span>
            <strong>Mobile number verified</strong>
            <p>
              <b>{phoneVerified}</b> is confirmed. To protect student-only case
              files, verify your @{COLLEGE_EMAIL_DOMAIN} college email to finish
              registration.
            </p>
            <form
              className="auth-email-form"
              onSubmit={(event) => void handleEmailLink(event)}
            >
              <label htmlFor="phone-college-email">College email</label>
              <input
                id="phone-college-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={`you@${COLLEGE_EMAIL_DOMAIN}`}
                autoComplete="email"
                required
                disabled={busy || !firebaseConfigured}
              />
              <small>
                We’ll link this address to your verified mobile account. Open
                the email link on this same device.
              </small>
              <button
                type="submit"
                className="auth-email-submit"
                disabled={busy || !firebaseConfigured || !email.trim()}
              >
                {busy ? "Sending verification link..." : "Verify college email"}
                <ArrowRight size={15} />
              </button>
            </form>
          </div>
        ) : smsSent ? (
          <form
            className="auth-email-form"
            onSubmit={(event) => void handleVerifyPhoneCode(event)}
          >
            <label htmlFor="sms-code">Six-digit SMS code</label>
            <input
              id="sms-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={smsCode}
              onChange={(event) =>
                setSmsCode(event.target.value.replace(/\D/g, ""))
              }
              placeholder="000000"
              required
              disabled={busy || !firebaseConfigured}
            />
            <small>
              Enter the code sent to <b>{phone}</b>. The code expires shortly.
            </small>
            <button
              type="submit"
              className="auth-email-submit"
              disabled={busy || !firebaseConfigured || smsCode.length !== 6}
            >
              {busy ? "Checking code..." : "Verify mobile number"}
              <ShieldCheck size={15} />
            </button>
            <button
              type="button"
              className="auth-phone-change"
              onClick={() => {
                phoneConfirmation.current = null;
                setSmsSent(false);
                setSmsCode("");
                setError("");
              }}
            >
              Use a different number
            </button>
          </form>
        ) : (
          <form
            className="auth-email-form auth-phone-form"
            onSubmit={(event) => void handleSendPhoneCode(event)}
          >
            <label htmlFor="student-phone">Student mobile number</label>
            <input
              id="student-phone"
              type="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+1 555 010 2040"
              autoComplete="tel"
              required
              disabled={busy || !firebaseConfigured}
            />
            <small>
              Include your country code. Firebase checks reCAPTCHA before
              sending the one-time code.
            </small>
            <label className="sms-consent">
              <input
                type="checkbox"
                checked={phoneConsent}
                onChange={(event) => setPhoneConsent(event.target.checked)}
              />{" "}
              <span>
                Send me a one-time verification SMS. Standard carrier rates may
                apply. Firebase processes this number to prevent abuse.
              </span>
            </label>
            <button
              type="submit"
              className="auth-email-submit"
              disabled={
                busy || !firebaseConfigured || !phone.trim() || !phoneConsent
              }
            >
              {busy
                ? "Sending verification code..."
                : "Send SMS verification code"}
              <ArrowRight size={15} />
            </button>
            <div ref={recaptchaContainer} className="recaptcha-host" />
          </form>
        )}
        {error && (
          <p className="auth-dialog-error" role="alert">
            {error}
          </p>
        )}
        <p className="auth-dialog-footnote">
          The email link verifies your college address and signs you in. No
          password required.
        </p>
      </section>
    </div>
  );
}
