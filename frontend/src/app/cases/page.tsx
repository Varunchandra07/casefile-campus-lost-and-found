"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Plus, Search } from "lucide-react";
import { CaseFileCard, type CaseFile } from "@/components/case-file-card";
import { SiteHeader } from "@/components/site-header";
import { AuthGate } from "@/components/auth-gate";
import { CASE_FILES } from "@/lib/mock-data";
import { getBearerToken } from "@/lib/firebase";

type ApiItem = {
  id: string;
  kind: "lost" | "found";
  case_number: string;
  title: string;
  category: string;
  zone_id: string;
  status: string;
  created_at: string;
};

const displayTime = (value: string) =>
  new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

function fromApi(item: ApiItem): CaseFile {
  return {
    id: item.id,
    number: item.case_number,
    title: item.title,
    type: item.kind === "lost" ? "Case" : "Evidence",
    category: item.category,
    zone: item.zone_id.replaceAll("-", " "),
    when: displayTime(item.created_at),
    status:
      item.status === "closed" || item.status === "returned"
        ? "Case closed"
        : item.status === "claimed"
          ? "Awaiting pickup"
          : item.kind === "found"
            ? "New evidence"
            : "Investigating",
    accent: item.kind === "lost" ? "amber" : "blue",
    icon: item.kind === "lost" ? "🔍" : "📦",
  };
}

function CasesWorkspace() {
  const [files, setFiles] = useState<CaseFile[]>(CASE_FILES);
  const [activeTab, setActiveTab] = useState<
    "all" | "cases" | "evidence" | "closed"
  >("all");
  const [query, setQuery] = useState("");
  const openCount = files.filter(
    (file) => file.status !== "Case closed",
  ).length;
  const leadCount = files.filter((file) => Boolean(file.lead)).length;
  const closedCount = files.filter(
    (file) => file.status === "Case closed",
  ).length;
  const visibleFiles = files.filter((file) => {
    const matchesTab =
      activeTab === "all" ||
      (activeTab === "cases" &&
        file.type === "Case" &&
        file.status !== "Case closed") ||
      (activeTab === "evidence" && file.type === "Evidence") ||
      (activeTab === "closed" && file.status === "Case closed");
    const haystack =
      `${file.number} ${file.title} ${file.category} ${file.zone}`.toLowerCase();
    return matchesTab && haystack.includes(query.trim().toLowerCase());
  });

  useEffect(() => {
    try {
      localStorage.removeItem("casefile-last-report");
    } catch {
      // Case data continues to load when browser storage is unavailable.
    }
    const apiBase =
      process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";
    void getBearerToken()
      .then((token) =>
        fetch(`${apiBase}/me/items`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      )
      .then((response) =>
        response.ok ? (response.json() as Promise<ApiItem[]>) : [],
      )
      .then((items) => {
        if (items.length)
          setFiles((current) => [
            ...items.map(fromApi),
            ...current.filter(
              (file) => !items.some((item) => item.id === file.id),
            ),
          ]);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="cases-page">
        <div className="page-topline">
          <span className="breadcrumb">
            YOUR DESK <span>/</span> MY FILES
          </span>
          <span className="secure-badge">◈ PRIVATE TO YOU</span>
        </div>
        <div className="cases-title-row">
          <div>
            <div className="section-kicker">THE CASE BOARD</div>
            <h1>
              Every clue,
              <br />
              <em>in one place.</em>
            </h1>
          </div>
          <Link href="/report/lost" className="button button-amber">
            <Plus size={16} /> New report
          </Link>
        </div>
        <div className="case-summary">
          <div>
            <span>OPEN FILES</span>
            <strong>{String(openCount).padStart(2, "0")}</strong>
            <small>Cases and Evidence in progress</small>
          </div>
          <div>
            <span>POTENTIAL LEADS</span>
            <strong className="summary-gold">
              {String(leadCount).padStart(2, "0")}
            </strong>
            <small>Possible matches to review</small>
          </div>
          <div>
            <span>RETURNED HOME</span>
            <strong className="summary-green">
              {String(closedCount).padStart(2, "0")}
            </strong>
            <small>Case files closed</small>
          </div>
          <div className="summary-stamp">
            FILED
            <br />
            WITH CARE
          </div>
        </div>
        <div className="case-toolbar">
          <div
            className="case-tabs"
            role="group"
            aria-label="Filter case files"
          >
            {(
              [
                ["all", "All files", files.length],
                [
                  "cases",
                  "Cases",
                  files.filter(
                    (file) =>
                      file.type === "Case" && file.status !== "Case closed",
                  ).length,
                ],
                [
                  "evidence",
                  "Evidence",
                  files.filter((file) => file.type === "Evidence").length,
                ],
                ["closed", "Closed", closedCount],
              ] as const
            ).map(([tab, label, count]) => (
              <button
                key={tab}
                type="button"
                aria-pressed={activeTab === tab}
                className={`case-tab ${activeTab === tab ? "active" : ""}`}
                onClick={() => setActiveTab(tab)}
              >
                {label} <span>{String(count).padStart(2, "0")}</span>
              </button>
            ))}
          </div>
          <label className="file-search">
            <Search size={15} />
            <span className="sr-only">Search files</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search files"
            />
          </label>
        </div>
        <section className="all-files-grid">
          {visibleFiles.length ? (
            visibleFiles.map((file) => (
              <CaseFileCard file={file} key={file.id} />
            ))
          ) : (
            <div className="files-empty-state">
              <strong>No files found</strong>
              <span>
                Try a different search or choose another case-board tab.
              </span>
            </div>
          )}
          <Link href="/report/found" className="add-evidence-card">
            <span>
              <Plus size={20} />
            </span>
            <strong>Have something to add?</strong>
            <small>Found an item on campus? Log the Evidence here.</small>
            <b>
              Report found item <ArrowRight size={14} />
            </b>
          </Link>
        </section>
        <div className="cases-footnote">
          Each file is private to you. Details used for verification are never
          shared with other students.
        </div>
      </main>
    </div>
  );
}

export default function CasesPage() {
  return (
    <AuthGate>
      <CasesWorkspace />
    </AuthGate>
  );
}
