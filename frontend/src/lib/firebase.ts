"use client";

import type { Auth, UserCredential } from "firebase/auth";
import { getApp, getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  isSignInWithEmailLink,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
} from "firebase/auth";

let clientAuth: Auth | null = null;
export const COLLEGE_EMAIL_DOMAIN = (
  process.env.NEXT_PUBLIC_COLLEGE_EMAIL_DOMAIN ?? "smru.in"
).replace(/^@/, "");

function firebaseConfig() {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID;
  if (!apiKey || !authDomain || !projectId || !appId) return null;
  return { apiKey, authDomain, projectId, appId };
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

export async function signInWithGoogle(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth)
    throw new Error("Google sign-in is not configured for this preview.");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ hd: COLLEGE_EMAIL_DOMAIN });
  const credential = await signInWithPopup(auth, provider);
  if (!isCollegeEmail(credential.user.email)) {
    await auth.signOut();
    throw new Error(
      `Use your verified @${COLLEGE_EMAIL_DOMAIN} college account.`,
    );
  }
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
  if (!auth) throw new Error("Email sign-in is not configured for this site.");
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
  if (!auth) throw new Error("Email sign-in is not configured for this site.");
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
  const credential = await signInWithEmailLink(auth, normalizedEmail, link);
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
  return token ?? "demo-member";
}
