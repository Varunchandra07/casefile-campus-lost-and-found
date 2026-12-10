"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { onAuthStateChanged, type Unsubscribe } from "firebase/auth";
import { ArrowRight, ArrowUpRight, ShieldCheck, Sparkles } from "lucide-react";
import { getFirebaseAuth, getBearerToken } from "@/lib/firebase";
import { subscribeToAgentEvents, type AgentEventItem, type AgentName } from "@/lib/agent-events";

const SAMPLE_EVENTS: AgentEventItem[] = [
  { id: "sample-intake", case_id: "case-0042", agent: "intake", action: "completed", detail: "Prepared your headphone report and extracted six public details.", created_at: new Date().toISOString() },
  { id: "sample-detective", case_id: "case-0042", agent: "detective", action: "lead_created", detail: "Found a possible match near the North Library.", created_at: new Date(Date.now() - 120_000).toISOString() },
  { id: "sample-next", case_id: "case-0042", agent: "detective", action: "review", detail: "Ownership verification is ready when you are.", created_at: new Date(Date.now() - 240_000).toISOString() },
];

const AGENT_LABELS: Record<AgentName, string> = {
  intake: "Intake agent",
  detective: "Detective agent",
  verifier: "Verifier agent",
  coordinator: "Coordinator agent",
};

const AGENT_STYLE: Record<AgentName, string> = {
  intake: "gold",
  detective: "violet",
  verifier: "blue",
  coordinator: "green",
};

function relativeTime(value: string): string {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (!Number.isFinite(seconds)) return "Recently";
  const [amount, unit] = seconds < 60 ? [seconds, "second"] : seconds < 3600 ? [Math.round(seconds / 60), "minute"] : [Math.round(seconds / 3600), "hour"];
  return new Intl.RelativeTimeFormat("en", { numeric: "auto" }).format(-amount, unit as Intl.RelativeTimeFormatUnit);
}

async function fetchEvents(): Promise<AgentEventItem[]> {
  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";
  const token = await getBearerToken();
  const response = await fetch(`${apiBase}/agent-events`, { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) return [];
  return await response.json() as AgentEventItem[];
}

export function DetectiveNotebook() {
  const [events, setEvents] = useState<AgentEventItem[]>(SAMPLE_EVENTS);
  const [isLive, setIsLive] = useState(false);

  useEffect(() => {
    let active = true;
    let stopAuth: Unsubscribe | undefined;
    let stopEvents: Unsubscribe | null = null;
    let pollTimer: ReturnType<typeof setInterval> | undefined;

    function stopPolling() {
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = undefined;
    }

    async function poll() {
      try {
        const latest = await fetchEvents();
        if (active) {
          setEvents(latest.length ? latest.slice(0, 8) : SAMPLE_EVENTS);
          setIsLive(latest.length > 0);
        }
      } catch {
        if (active) {
          setEvents(SAMPLE_EVENTS);
          setIsLive(false);
        }
      }
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      void poll();
      pollTimer = setInterval(() => void poll(), 2500);
    } else {
      stopAuth = onAuthStateChanged(auth, (user) => {
        stopEvents?.();
        stopEvents = null;
        stopPolling();
        if (!user) {
          void poll();
          pollTimer = setInterval(() => void poll(), 2500);
          return;
        }
        stopEvents = subscribeToAgentEvents((latest) => {
          if (active) {
            setEvents(latest.length ? latest : SAMPLE_EVENTS);
            setIsLive(latest.length > 0);
          }
        }, () => void poll());
        if (!stopEvents) void poll();
      });
    }
    return () => {
      active = false;
      stopAuth?.();
      stopEvents?.();
      stopPolling();
    };
  }, []);

  const newestEvent = events[0];
  return (
    <aside className="notebook-panel">
      <div className="notebook-header"><div><span className="notebook-icon"><Sparkles size={16} /></span><span><small>{isLive ? "LIVE AGENT ACTIVITY" : "SAMPLE AGENT ACTIVITY"}</small><strong>Detective&apos;s notebook</strong></span></div><span className={`stream-pill ${isLive ? "" : "demo"}`}><i /> {isLive ? "LIVE" : "DEMO"}</span></div>
      <p className="notebook-intro">{isLive ? "Your investigation is moving. Here&apos;s what the agents found." : "A preview of the updates members see as the team investigates."}</p>
      <div className="notebook-timeline">{events.map((event, index) => (
        <article className="event-row" key={event.id}>
          <div className={`agent-avatar ${AGENT_STYLE[event.agent]}`}>{event.agent.slice(0, 2).toUpperCase()}</div>
          <div className="event-content"><div className="event-title"><strong>{AGENT_LABELS[event.agent]}</strong><time>{relativeTime(event.created_at)}</time></div><p>{event.detail}</p></div>
          {index < events.length - 1 && <span className="event-line" />}
        </article>
      ))}</div>
      <div className="notebook-foot"><span className="privacy-lock"><ShieldCheck size={13} /> {isLive ? "Private to your account" : "Sample feed for the demo"}</span><Link href={isLive && newestEvent ? `/cases/${newestEvent.case_id}` : "/cases/case-0042"}>Open case <ArrowRight size={13} /></Link></div>
      <div className="next-step-card"><div className="next-step-icon">&#10022;</div><div><small>{isLive ? "YOUR NEXT MOVE" : "PREVIEW"}</small><strong>Review your case files</strong><span>Open a Lead to begin private verification.</span></div><Link href="/cases" aria-label="Review your case files"><ArrowUpRight size={16} /></Link></div>
    </aside>
  );
}
