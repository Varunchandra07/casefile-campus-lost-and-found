"use client";

import { collection, getFirestore, limit, onSnapshot, orderBy, query, where, type Unsubscribe } from "firebase/firestore";
import { getFirebaseAuth } from "@/lib/firebase";

export type AgentName = "intake" | "detective" | "verifier" | "coordinator";

export type AgentEventItem = {
  id: string;
  case_id: string;
  agent: AgentName;
  action: string;
  detail: string;
  created_at: string;
};

function isAgentName(value: unknown): value is AgentName {
  return value === "intake" || value === "detective" || value === "verifier" || value === "coordinator";
}

function eventFromData(id: string, data: Record<string, unknown>): AgentEventItem | null {
  if (typeof data.case_id !== "string" || typeof data.detail !== "string" || !isAgentName(data.agent)) return null;
  const created = data.created_at;
  const createdAt = created && typeof created === "object" && "toDate" in created
    ? String((created as { toDate: () => Date }).toDate().toISOString())
    : typeof created === "string" ? created : new Date().toISOString();
  return { id, case_id: data.case_id, agent: data.agent, action: typeof data.action === "string" ? data.action : "update", detail: data.detail, created_at: createdAt };
}

export function subscribeToAgentEvents(onEvents: (events: AgentEventItem[]) => void, onError: () => void): Unsubscribe | null {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  if (!auth || !user) return null;
  const events = collection(getFirestore(auth.app), "agent_events");
  const userEvents = query(events, where("uid", "==", user.uid), orderBy("created_at", "desc"), limit(8));
  return onSnapshot(userEvents, (snapshot) => {
    const rows = snapshot.docs.flatMap((document) => {
      const event = eventFromData(document.id, document.data());
      return event ? [event] : [];
    });
    onEvents(rows);
  }, onError);
}
