"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Clock3,
  Fingerprint,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AuthGate } from "@/components/auth-gate";
import { CASE_FILES } from "@/lib/mock-data";
import { getBearerToken } from "@/lib/firebase";
import type { CaseFile } from "@/components/case-file-card";

type ApiItem = {
  id: string;
  kind: "lost" | "found";
  case_number: string;
  title: string;
  user_description: string;
  category: string;
  zone_id: string;
  status: string;
  created_at: string;
};
type Lead = {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  score: number;
  breakdown: {
    semantic: number;
    visual: number | null;
    attributes: number | null;
    location: number | null;
    time: number | null;
  };
  reasons: string[];
  status: string;
};

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";

function fileFromApi(item: ApiItem): CaseFile {
  return {
    id: item.id,
    number: item.case_number,
    title: item.title,
    type: item.kind === "lost" ? "Case" : "Evidence",
    category: item.category,
    zone: item.zone_id.replaceAll("-", " "),
    when: new Intl.DateTimeFormat("en", {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(item.created_at)),
    status:
      item.status === "closed" || item.status === "returned"
        ? "Case closed"
        : item.status === "claimed"
          ? "Awaiting pickup"
          : "Investigating",
    accent: item.kind === "lost" ? "amber" : "blue",
    icon: item.kind === "lost" ? "🔎" : "📦",
  };
}

function CaseDetailWorkspace() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [file, setFile] = useState<CaseFile>(
    CASE_FILES.find((item) => item.id === id) ?? CASE_FILES[0],
  );
  const [lead, setLead] = useState<Lead | null>(null);
  const [caseStage, setCaseStage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadCase() {
      const token = await getBearerToken();
      const headers = { Authorization: `Bearer ${token}` };
      try {
        const itemResponse = await fetch(
          `${API_BASE}/items/${encodeURIComponent(id)}`,
          { headers },
        );
        if (itemResponse.ok) {
          const item = (await itemResponse.json()) as ApiItem;
          const leadResponse = await fetch(
            `${API_BASE}/items/${encodeURIComponent(id)}/leads`,
            { headers },
          );
          const leads = leadResponse.ok
            ? ((await leadResponse.json()) as Lead[])
            : [];
          if (active) {
            setFile(fileFromApi(item));
            setCaseStage(
              item.status === "closed" || item.status === "returned"
                ? 3
                : item.status === "claimed"
                  ? 2
                  : item.status === "matched"
                    ? 1
                    : 0,
            );
            setLead(leads[0] ?? null);
          }
        }
      } catch {
        // Seeded case files remain available while the API is offline.
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadCase();
    return () => {
      active = false;
    };
  }, [id]);

  const isFound = file.type === "Evidence";
  const breakdown = lead
    ? [
        { label: "Description", value: lead.breakdown.semantic },
        { label: "Visual clues", value: lead.breakdown.visual },
        { label: "Attributes", value: lead.breakdown.attributes },
        { label: "Location", value: lead.breakdown.location },
        { label: "Time window", value: lead.breakdown.time },
      ].filter(
        (row): row is { label: string; value: number } => row.value !== null,
      )
    : [
        { label: "Item details", value: 0.98 },
        { label: "Location", value: 0.88 },
        { label: "Time window", value: 0.93 },
      ];
  const score = lead ? Math.round(lead.score * 100) : 94;
  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="detail-page">
        <Link href="/cases" className="back-link">
          <ArrowLeft size={15} /> Back to my files
        </Link>
        <div className="detail-grid">
          <section className="detail-main">
            <div className="detail-file-label">
              <span className="file-number">{file.number}</span>
              <span className="detail-status">
                <i /> {file.status}
              </span>
            </div>
            <div className={`detail-object ${file.accent}`}>
              <div className="object-shadow" />
              <span>{file.icon}</span>
              <div className="object-badge">
                {isFound ? "EVIDENCE LOGGED" : "CASE OPEN"}
              </div>
            </div>
            <div className="detail-category">
              {file.category} <span>·</span> {file.type}
            </div>
            <h1>{file.title}</h1>
            <p className="detail-description">
              {isFound
                ? "This Evidence is part of the campus detective network. Private ownership clues remain hidden."
                : "Your Case is being checked against nearby Evidence. A Lead is only a possibility until ownership is verified."}
            </p>
            <ol className="case-progress-timeline" aria-label="Case progress">
              {[
                { title: "Reported", note: "File opened" },
                { title: "Lead found", note: "Clues compared" },
                { title: "Verified", note: "Owner confirmed" },
                { title: "Returned", note: "Handed over safely" },
              ].map((step, index) => (
                <li
                  key={step.title}
                  className={`${index <= caseStage ? "is-done" : ""} ${index === caseStage ? "is-active" : ""}`}
                >
                  <span className="timeline-dot">
                    {index < caseStage ? (
                      <Check size={11} />
                    ) : (
                      String(index + 1).padStart(2, "0")
                    )}
                  </span>
                  <span className="timeline-copy">
                    <strong>{step.title}</strong>
                    <small>{step.note}</small>
                  </span>
                </li>
              ))}
            </ol>
            <div className="detail-facts">
              <div>
                <MapPin size={16} />
                <span>
                  <small>{isFound ? "FOUND AT" : "LAST SEEN"}</small>
                  <strong>{file.zone}</strong>
                </span>
              </div>
              <div>
                <Clock3 size={16} />
                <span>
                  <small>{isFound ? "LOGGED ON" : "FILED ON"}</small>
                  <strong>{file.when}</strong>
                </span>
              </div>
            </div>
            <div className="detail-note">
              <ShieldCheck size={16} />
              <span>
                <strong>Your private details are protected.</strong>
                <small>
                  Only the Verifier uses owner-only clues during an
                  Interrogation.
                </small>
              </span>
            </div>
          </section>
          <aside className="lead-panel">
            <div className="lead-panel-top">
              <span className="lead-panel-icon">
                <Sparkles size={17} />
              </span>
              <span>
                <small>DETECTIVE AGENT FOUND</small>
                <strong>{lead ? "A possible Lead" : "Lead review"}</strong>
              </span>
              <span className="lead-live">
                <i /> {lead ? "READY" : loading ? "SEARCHING" : "DEMO"}
              </span>
            </div>
            <div className="match-score-row">
              <div
                className="score-circle"
                style={{
                  background: `conic-gradient(#779b77 0deg ${score * 3.6}deg,#e0e5dc ${score * 3.6}deg 360deg)`,
                }}
              >
                <div>
                  <strong>{score}</strong>
                  <small>%</small>
                </div>
              </div>
              <div>
                <div className="score-label">
                  {lead ? "MATCH SIGNAL" : "SAMPLE LEAD"}
                </div>
                <p>
                  A score helps prioritize review; it never proves ownership.
                </p>
              </div>
            </div>
            <div className="match-breakdown">
              {breakdown.map((bar) => (
                <div className="breakdown-row" key={bar.label}>
                  <div className="breakdown-label">
                    <span>{bar.label}</span>
                    <strong>{Math.round(bar.value * 100)}%</strong>
                  </div>
                  <div className="breakdown-track">
                    <i style={{ width: `${bar.value * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="lead-reasons">
              <div className="reason-title">
                <Fingerprint size={15} /> WHY IT SURFACED
              </div>
              {(
                lead?.reasons ?? [
                  "Item traits, location, and timing are shown as sample signals.",
                  "Only the Case owner can begin an Interrogation.",
                ]
              ).map((reason) => (
                <p key={reason}>
                  <Check size={14} /> {reason}
                </p>
              ))}
            </div>
            {!isFound && lead ? (
              <Link
                href={`/claims/${lead.id}`}
                className="button button-amber claim-button"
              >
                This might be mine <ArrowUpRight size={16} />
              </Link>
            ) : (
              <Link href="/cases" className="button button-dark claim-button">
                {isFound ? "Back to my files" : "Refresh my files"}
                <ArrowUpRight size={16} />
              </Link>
            )}
            <div className="lead-footnote">
              <ShieldCheck size={13} /> Three private questions protect the
              rightful owner.
            </div>
            <div className="mini-notebook">
              <div className="mini-note-title">
                <span>
                  <Sparkles size={13} /> DETECTIVE&apos;S NOTEBOOK
                </span>
                <span>{lead ? "LIVE" : "DEMO"}</span>
              </div>
              <p>
                {lead?.reasons[0] ??
                  "A promising Lead is a starting point. Private verification comes next."}
              </p>
              <span className="note-agent">DETECTIVE AGENT · MATCH REVIEW</span>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default function CaseDetailPage() {
  return (
    <AuthGate>
      <CaseDetailWorkspace />
    </AuthGate>
  );
}
