"use client";

import type { Auth, ConfirmationResult, UserCredential } from "firebase/auth";
import { getApp, getApps, initializeApp } from "firebase/app";
import {
  EmailAuthProvider,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  linkWithCredential,
  RecaptchaVerifier,
  sendSignInLinkToEmail,
  signInWithPhoneNumber,
  signInWithEmailLink,
  signInWithPopup,
  signInWithRedirect,
} from "firebase/auth";

let clientAuth: Auth | null = null;
const FIREBASE_CONFIG_MISSING =
  "Firebase is not configured for this build. Add the Firebase web app settings and rebuild the site.";
export type DemoPersonaKey = "owner" | "finder" | "desk";
export const DEMO_PERSONAS: Record<
  DemoPersonaKey,
  { name: string; token: string; email: string }
> = {
  owner: { name: "Maya Rao", token: "demo-owner", email: "maya.rao@smru.in" },
  finder: {
    name: "Alex Chen",
    token: "demo-finder",
    email: "alex.chen@smru.in",
  },
  desk: { name: "Desk Officer", token: "demo-desk", email: "desk@smru.in" },
};
const DEMO_PERSONA_KEY = "casefile-demo-persona";
const DEMO_PERSONA_EVENT = "casefile-demo-persona-changed";
export const COLLEGE_EMAIL_DOMAIN = (
  process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAIN ?? "smru.in"
).replace(/^@/, "");

function firebaseConfig() {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;
  const messagingSenderId =
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID;
  const measurementId = process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID;
  if (!apiKey || !authDomain || !projectId || !appId) return null;
  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
    measurementId,
  };
}

export function isFirebaseConfigured(): boolean {
  return firebaseConfig() !== null;
}

export function getFirebaseAuth(): Auth | null {
  if (typeof window === "undefined") return null;
  if (clientAuth) return clientAuth;
  const config = firebaseConfig();
  if (!config) return null;
  const app = getApps().length ? getApp() : initializeApp(config);
  clientAuth = getAuth(app);
  return clientAuth;
}

export function isDemoModeAvailable(): boolean {
  return process.env.NODE_ENV === "development" && getFirebaseAuth() === null;
}

export function getDemoPersona(): DemoPersonaKey | null {
  if (typeof window === "undefined" || !isDemoModeAvailable()) return null;
  try {
    const value = window.sessionStorage.getItem(DEMO_PERSONA_KEY);
    return value === "owner" || value === "finder" || value === "desk"
      ? value
      : null;
  } catch {
    return null;
  }
}

export function setDemoPersona(persona: DemoPersonaKey): void {
  if (!isDemoModeAvailable()) return;
  try {
    window.sessionStorage.setItem(DEMO_PERSONA_KEY, persona);
    window.dispatchEvent(new Event(DEMO_PERSONA_EVENT));
  } catch {
    throw new Error(
      "Demo mode could not start because session storage is unavailable.",
    );
  }
}

export function clearDemoPersona(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(DEMO_PERSONA_KEY);
    window.dispatchEvent(new Event(DEMO_PERSONA_EVENT));
  } catch {
    // The live Firebase account remains available if browser storage is disabled.
  }
}

export function subscribeToDemoPersona(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(DEMO_PERSONA_EVENT, onChange);
  return () => window.removeEventListener(DEMO_PERSONA_EVENT, onChange);
}

export async function signInWithGoogle(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error(FIREBASE_CONFIG_MISSING);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ hd: COLLEGE_EMAIL_DOMAIN });
  let credential: UserCredential | null = null;
  try {
    credential = await signInWithPopup(auth, provider);
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (
      code !== "auth/popup-blocked" &&
      code !== "auth/operation-not-supported-in-this-environment"
    )
      throw error;
    await signInWithRedirect(auth, provider);
    return;
  }
  if (!isCollegeEmail(credential.user.email)) {
    await auth.signOut();
    throw new Error(
      `Use your verified @${COLLEGE_EMAIL_DOMAIN} college account.`,
    );
  }
}

export async function completeGoogleSignInRedirect(): Promise<boolean> {
  const auth = getFirebaseAuth();
  if (!auth) return false;
  const credential = await getRedirectResult(auth);
  if (!credential) return false;
  if (!isCollegeEmail(credential.user.email)) {
    await auth.signOut();
    throw new Error(
      `Use your verified @${COLLEGE_EMAIL_DOMAIN} college account.`,
    );
  }
  return true;
}

export function createPhoneRecaptchaVerifier(
  container: HTMLElement,
): RecaptchaVerifier {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error(FIREBASE_CONFIG_MISSING);
  return new RecaptchaVerifier(auth, container, { size: "invisible" });
}

export async function sendPhoneVerificationCode(
  phoneNumber: string,
  verifier: RecaptchaVerifier,
): Promise<ConfirmationResult> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error(FIREBASE_CONFIG_MISSING);
  return signInWithPhoneNumber(auth, phoneNumber, verifier);
}

export function isCollegeEmail(email: string | null | undefined): boolean {
  return Boolean(
    email &&
    new RegExp(
      `^[^\\s@]+@${COLLEGE_EMAIL_DOMAIN.replaceAll(".", "\\.")}$`,
      "i",
    ).test(email.trim()),
  );
}

export async function sendCollegeEmailSignInLink(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  const normalizedEmail = email.trim().toLowerCase();
  if (!auth) throw new Error(FIREBASE_CONFIG_MISSING);
  if (!isCollegeEmail(normalizedEmail)) {
    throw new Error(
      `Enter your college address ending in @${COLLEGE_EMAIL_DOMAIN}.`,
    );
  }
  await sendSignInLinkToEmail(auth, normalizedEmail, {
    url: `${window.location.origin}/auth/complete`,
    handleCodeInApp: true,
  });
  try {
    window.sessionStorage.setItem(
      "casefile-email-link-address",
      normalizedEmail,
    );
  } catch {
    // The completion page asks for the address if browser storage is unavailable.
  }
}

export function isCollegeEmailSignInLink(link: string): boolean {
  const auth = getFirebaseAuth();
  return Boolean(auth && isSignInWithEmailLink(auth, link));
}

export async function completeCollegeEmailSignIn(
  email: string,
  link: string,
): Promise<UserCredential> {
  const auth = getFirebaseAuth();
  const normalizedEmail = email.trim().toLowerCase();
  if (!auth) throw new Error(FIREBASE_CONFIG_MISSING);
  if (!isCollegeEmail(normalizedEmail)) {
    throw new Error(
      `Enter your college address ending in @${COLLEGE_EMAIL_DOMAIN}.`,
    );
  }
  if (!isSignInWithEmailLink(auth, link)) {
    throw new Error(
      "This sign-in link is invalid or has expired. Request a new one.",
    );
  }
  const currentUser = auth.currentUser;
  const phoneOnlyUser = currentUser?.phoneNumber && !currentUser.email;
  const credential = phoneOnlyUser
    ? await linkWithCredential(
        currentUser,
        EmailAuthProvider.credentialWithLink(normalizedEmail, link),
      )
    : await signInWithEmailLink(auth, normalizedEmail, link);
  try {
    window.sessionStorage.removeItem("casefile-email-link-address");
  } catch {
    // Sign-in is complete even when browser storage cannot be cleared.
  }
  return credential;
}

export function rememberedCollegeEmail(): string {
  try {
    return window.sessionStorage.getItem("casefile-email-link-address") ?? "";
  } catch {
    return "";
  }
}

export async function getBearerToken(): Promise<string> {
  const token = await getFirebaseAuth()?.currentUser?.getIdToken();
  if (token) return token;
  const persona = getDemoPersona();
  return persona ? DEMO_PERSONAS[persona].token : "demo-member";
}
