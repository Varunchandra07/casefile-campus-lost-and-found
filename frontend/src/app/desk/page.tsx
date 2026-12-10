"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowRight, ArrowUpRight, Check, Clock3, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AuthGate } from "@/components/auth-gate";
import { getFirebaseAuth } from "@/lib/firebase";

type DeskStats = { items_in_care: number; awaiting_pickup: number; claims_needing_review: number; returns_completed: number };
type QueueItem = { id: string; case_number: string; title: string; kind: "lost" | "found"; status: string; created_at: string };
type Handover = { id: string; lead_id: string; case_number: string; item_title: string; expires_at: string };
type FlaggedClaim = { id: string; lead_id: string; claimant_uid: string; attempts: number; flag_reason: string; created_at: string };
type DeskData = { stats: DeskStats; queue: QueueItem[]; handovers: Handover[]; flags: FlaggedClaim[] };

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";
const EMPTY_STATS: DeskStats = { items_in_care: 0, awaiting_pickup: 0, claims_needing_review: 0, returns_completed: 0 };

async function deskToken(): Promise<string> {
  const auth = getFirebaseAuth();
  if (!auth) return "demo-desk";
  return auth.currentUser?.getIdToken() ?? "demo-member";
}

async function request<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: { message?: string }; detail?: string };
    throw new Error(body.error?.message ?? body.detail ?? "Desk data could not be loaded.");
  }
  return await response.json() as T;
}

function emptyData(): DeskData {
  return { stats: EMPTY_STATS, queue: [], handovers: [], flags: [] };
}

function DeskWorkspace() {
  const [data, setData] = useState<DeskData>(emptyData);
  const [search, setSearch] = useState("");
  const [handoverId, setHandoverId] = useState("");
  const [pickupCode, setPickupCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    const token = await deskToken();
    const [stats, queue, handovers, flags] = await Promise.all([
      request<DeskStats>("/admin/stats", token),
      request<QueueItem[]>("/desk/queue", token),
      request<Handover[]>("/handovers", token),
      request<FlaggedClaim[]>("/admin/flags", token),
    ]);
    setData({ stats, queue, handovers, flags });
  }, []);

  useEffect(() => {
    let active = true;
    // Initial fetch updates the view when the desk API responds.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh().catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "The desk queue is unavailable.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]);

  async function confirmHandover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      const token = await deskToken();
      await request("/handovers/confirm", token, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handover_id: handoverId, pickup_code: pickupCode }),
      });
      setPickupCode("");
      setNotice("Handover confirmed. Both reporters have been notified and the Case is closed.");
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The handover could not be confirmed.");
    } finally {
      setSubmitting(false);
    }
  }

  const visibleQueue = data.queue.filter((item) => `${item.case_number} ${item.title} ${item.status}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <div className="app-shell"><SiteHeader /><main className="desk-page">
      <div className="page-topline"><span className="breadcrumb">CAMPUS OPERATIONS <span>/</span> DESK VIEW</span><span className="secure-badge">◈ STAFF PORTAL · PRIVATE</span></div>
      <div className="desk-heading"><div><div className="section-kicker">CAMPUS LOST &amp; FOUND</div><h1>Every return,<br /><em>handled with care.</em></h1></div><div className="desk-open"><i /> DESK WORKSPACE <span>·</span> LIVE QUEUE</div></div>
      <div className="desk-metrics">
        <div><span>ITEMS IN CARE</span><strong>{data.stats.items_in_care.toString().padStart(2, "0")}</strong><small><ShieldCheck size={13} /> Campus Evidence</small></div>
        <div><span>AWAITING PICKUP</span><strong>{data.stats.awaiting_pickup.toString().padStart(2, "0")}</strong><small><Clock3 size={13} /> Verified owners</small></div>
        <div><span>NEEDS REVIEW</span><strong>{data.stats.claims_needing_review.toString().padStart(2, "0")}</strong><small><ShieldAlert size={13} /> Flagged claims</small></div>
        <div><span>CASE CLOSED</span><strong>{data.stats.returns_completed.toString().padStart(2, "0")}</strong><small><Check size={13} /> Returned safely</small></div>
      </div>

      <div className="desk-workgrid">
        <section className="desk-queue">
          <div className="queue-heading"><div><div className="section-kicker">THE HANDOVER LOG</div><h2>Recent campus files</h2></div><label className="desk-search"><Search size={15} /><span className="sr-only">Search campus files</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search files" /></label></div>
          {error && <div className="desk-alert" role="alert"><ShieldAlert size={16} />{error}</div>}
          {notice && <div className="desk-success" role="status"><Check size={16} />{notice}</div>}
          <div className="queue-table"><div className="queue-row queue-head"><span>FILE</span><span>ITEM</span><span>TYPE</span><span>STATUS</span><span>UPDATED</span><span /></div>
            {loading ? <div className="desk-empty">Opening the campus records…</div> : visibleQueue.length ? visibleQueue.map((item) => <div className="queue-row" key={item.id}><span className="file-number">{item.case_number}</span><span className="queue-item">{item.title}</span><span>{item.kind === "lost" ? "Case" : "Evidence"}</span><span><i className={`queue-dot ${item.status === "closed" ? "green" : "amber"}`} />{item.status.replaceAll("_", " ")}</span><span>{new Intl.DateTimeFormat("en", { dateStyle: "short" }).format(new Date(item.created_at))}</span><span className="queue-open" aria-hidden="true"><ArrowUpRight size={15} /></span></div>) : <div className="desk-empty"><strong>No files in this view</strong><span>New Cases and Evidence appear here as soon as members report them.</span></div>}
          </div>
        </section>

        <aside className="desk-side-stack">
          <section className="desk-panel">
            <div className="section-kicker">VERIFIED OWNERS ONLY</div><h2>Confirm a handover</h2><p>Check the owner&apos;s one-time code in person before marking a return complete.</p>
            <div className="handover-pending-list"><strong>Awaiting collection <span>{data.handovers.length.toString().padStart(2, "0")}</span></strong>
              {data.handovers.length === 0 ? <small>No verified pickup is waiting right now.</small> : data.handovers.map((item) => <button key={item.id} type="button" className={`pending-handover ${handoverId === item.id ? "selected" : ""}`} onClick={() => setHandoverId(item.id)}><span><b>{item.case_number}</b><i>{item.item_title}</i></span><ArrowRight size={14} /></button>)}
            </div>
            <form className="handover-form" onSubmit={(event) => void confirmHandover(event)}>
              <label>Handover reference<input required value={handoverId} onChange={(event) => setHandoverId(event.target.value)} placeholder="Choose a waiting handover" /></label>
              <label>Six-digit pickup code<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={pickupCode} onChange={(event) => setPickupCode(event.target.value.replace(/\D/g, ""))} placeholder="000 000" /></label>
              <button className="button button-dark" type="submit" disabled={submitting || handoverId.length === 0 || pickupCode.length !== 6}>{submitting ? "Confirming…" : "Confirm return"}<Check size={15} /></button>
            </form>
            <small className="desk-privacy-note"><ShieldCheck size={12} /> Codes are checked securely and are never stored in plain text.</small>
          </section>

          <section className="desk-panel review-panel" id="flagged-claims">
            <div className="review-heading"><span className="flagged-icon"><ShieldAlert size={17} /></span><div><div className="section-kicker">STAFF REVIEW</div><h2>Claims to review</h2></div><b>{data.flags.length.toString().padStart(2, "0")}</b></div>
            {data.flags.length === 0 ? <p className="desk-muted-empty">No claims are flagged. Private answers and grades stay hidden from this queue.</p> : <ul className="flag-list">{data.flags.map((claim) => <li key={claim.id}><span><strong>Lead {claim.lead_id.slice(0, 8)}</strong><small>{claim.flag_reason}</small><i>{claim.attempts} attempts · claimant {claim.claimant_uid.slice(0, 8)}</i></span></li>)}</ul>}
          </section>
        </aside>
      </div>
      <div className="desk-footer-note"><Check size={14} /> A Lead is never proof of ownership. Verify the one-time code before handing over an item.</div>
    </main></div>
  );
}

export default function DeskPage() {
  return <AuthGate><DeskWorkspace /></AuthGate>;
}
