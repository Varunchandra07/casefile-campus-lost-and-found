"use client";

import { collection, getFirestore, limit, onSnapshot, orderBy, query, where, type Unsubscribe } from "firebase/firestore";
import { getFirebaseAuth, getBearerToken } from "@/lib/firebase";

export type CaseNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  read: boolean;
  created_at: string;
};

function normalize(id: string, data: Record<string, unknown>): CaseNotification | null {
  if (typeof data.title !== "string" || typeof data.body !== "string" || typeof data.link !== "string") return null;
  const created = data.created_at;
  const date = created && typeof created === "object" && "toDate" in created
    ? (created as { toDate: () => Date }).toDate().toISOString()
    : typeof created === "string" ? created : new Date().toISOString();
  return {
    id,
    type: typeof data.type === "string" ? data.type : "update",
    title: data.title,
    body: data.body,
    link: data.link,
    read: data.read === true,
    created_at: date,
  };
}

export function subscribeToNotifications(
  onNotifications: (notifications: CaseNotification[]) => void,
  onError: () => void,
): Unsubscribe | null {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!auth || !user) return null;
  const userNotifications = query(
    collection(getFirestore(auth.app), "notifications"),
    where("uid", "==", user.uid),
    orderBy("created_at", "desc"),
    limit(12),
  );
  return onSnapshot(userNotifications, (snapshot) => {
    onNotifications(snapshot.docs.flatMap((doc) => {
      const record = normalize(doc.id, doc.data());
      return record ? [record] : [];
    }));
  }, onError);
}

export async function fetchNotifications(): Promise<CaseNotification[]> {
  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";
  const token = await getBearerToken();
  const response = await fetch(`${apiBase}/notifications`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return [];
  return await response.json() as CaseNotification[];
}

export async function markNotificationRead(id: string): Promise<void> {
  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";
  const token = await getBearerToken();
  await fetch(`${apiBase}/notifications/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ read: true }),
  });
}
