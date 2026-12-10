"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Check,
  Clock3,
  EyeOff,
  FileSearch,
  Fingerprint,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CaseFileCard } from "@/components/case-file-card";
import { HeroScene } from "@/components/hero-scene";
import { MetricCard } from "@/components/metric-card";
import { SiteHeader } from "@/components/site-header";
import { DetectiveNotebook } from "@/components/detective-notebook";
import { ItemPhoto } from "@/components/item-photo";
import { RecoveryWalkthrough } from "@/components/recovery-walkthrough";
import { CASE_FILES } from "@/lib/mock-data";
import {
  DEMO_PERSONAS,
  isDemoModeAvailable,
  setDemoPersona,
  type DemoPersonaKey,
} from "@/lib/firebase";
import {
  fetchCampusStats,
  fetchPublicBoard,
  SAMPLE_PUBLIC_ITEMS,
  SAMPLE_PUBLIC_STATS,
  type PublicBoardItem,
  type PublicCampusStats,
} from "@/lib/public-board-data";

const DEMO_ENTRY_ROUTES: Record<DemoPersonaKey, string> = {
  owner: "/cases",
  finder: "/browse?kind=found",
  desk: "/desk",
};

export function HomeDashboard() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [campusStats, setCampusStats] =
    useState<PublicCampusStats>(SAMPLE_PUBLIC_STATS);
  const [recentItems, setRecentItems] = useState<PublicBoardItem[]>(
    SAMPLE_PUBLIC_ITEMS.slice(0, 3),
  );
  const [campusLive, setCampusLive] = useState(false);
  const [demoAvailable, setDemoAvailable] = useState(false);

  const refreshCampusFeed = useCallback(async () => {
    try {
      const [stats, items] = await Promise.all([
        fetchCampusStats(),
        fetchPublicBoard(),
      ]);
      setCampusStats(items.length ? stats : SAMPLE_PUBLIC_STATS);
      setRecentItems(
        items.length ? items.slice(0, 3) : SAMPLE_PUBLIC_ITEMS.slice(0, 3),
      );
      setCampusLive(items.length > 0);
    } catch {
      setCampusStats(SAMPLE_PUBLIC_STATS);
      setRecentItems(SAMPLE_PUBLIC_ITEMS.slice(0, 3));
      setCampusLive(false);
    }
  }, []);

  useEffect(() => {
    // Demo availability depends on Firebase initialized in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDemoAvailable(isDemoModeAvailable());
    void refreshCampusFeed();
    const timer = window.setInterval(() => void refreshCampusFeed(), 20_000);
    return () => window.clearInterval(timer);
  }, [refreshCampusFeed]);

  function launchDemo(persona: DemoPersonaKey) {
    setDemoPersona(persona);
    router.push(DEMO_ENTRY_ROUTES[persona]);
  }

  return (
    <div className="app-shell">
      <SiteHeader />
      <main>
        <section className="hero-panel">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="live-dot" /> CAMPUS LOST &amp; FOUND ·{" "}
              {campusLive ? "LIVE DISPATCH" : "DEMO CAMPUS"}
            </div>
            <motion.h1
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55 }}
            >
              Lost something?
              <br />
              <span>Let’s find its way</span>
              <br />
              back to you.
            </motion.h1>
            <p className="hero-description">
              Your campus has a new detective. Tell us what went missing, and
              our agents will follow every clue.
            </p>
            <div className="hero-actions">
              <Link href="/report/lost" className="button button-amber">
                Report something lost <ArrowRight size={16} />
              </Link>
              <Link href="/report/found" className="button button-quiet">
                <Plus size={17} /> I found something
              </Link>
            </div>
            {demoAvailable && (
              <div
                className="demo-persona-strip"
                aria-label="Try a demo persona"
              >
                <span className="demo-persona-label">INSTANT BROWSER DEMO</span>
                {(Object.keys(DEMO_PERSONAS) as DemoPersonaKey[]).map(
                  (persona) => (
                    <button
                      type="button"
                      key={persona}
                      onClick={() => launchDemo(persona)}
                    >
                      <span
                        className={`persona-orb ${persona}`}
                        aria-hidden="true"
                      >
                        {DEMO_PERSONAS[persona].name.slice(0, 1)}
                      </span>
                      <span>
                        {persona === "owner"
                          ? "Maya · Owner"
                          : persona === "finder"
                            ? "Alex · Finder"
                            : "Desk Officer"}
                      </span>
                      <ArrowUpRight size={12} aria-hidden="true" />
                    </button>
                  ),
                )}
              </div>
            )}
            <div className="trust-line">
              <ShieldCheck size={15} />
              <span>Your private details stay private</span>
              <span className="trust-divider" />{" "}
              <span>Always free for campus</span>
            </div>
          </div>
          <HeroScene />
          <div className="hero-side-note">
            <span>01</span>
            <span className="side-line" />
            <span>
              THE MISSING
              <br />
              PIECE
            </span>
          </div>
        </section>

        <section className="metrics-row" aria-label="Campus recovery metrics">
          <MetricCard
            icon={FileSearch}
            label="Open board files"
            value={String(campusStats.total_cases + campusStats.total_evidence)}
            delta={campusLive ? "Live campus total" : "Sample campus"}
          />
          <MetricCard
            icon={Sparkles}
            label="Active leads"
            value={String(campusStats.active_leads)}
            delta="Matches under review"
            tone="amber"
          />
          <MetricCard
            icon={Check}
            label="Cases reunited"
            value={String(campusStats.cases_closed)}
            delta="Verified returns"
            tone="blue"
          />
          <MetricCard
            icon={Clock3}
            label="Avg. return time"
            value={
              campusStats.avg_hours_to_return > 0
                ? `${campusStats.avg_hours_to_return} hrs`
                : "—"
            }
            delta={campusLive ? "Live data" : "Waiting for returns"}
          />
        </section>

        <section
          className="recent-board-section"
          aria-labelledby="recent-campus-files"
        >
          <div className="section-heading">
            <div>
              <div className="section-kicker">
                {campusLive ? "LIVE DISPATCH" : "DEMO CAMPUS"}
              </div>
              <h2 id="recent-campus-files">
                Recently logged on campus <span className="live-pulse" />
              </h2>
            </div>
            <Link href="/browse" className="text-link">
              Browse the public board <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="recent-board-grid">
            {recentItems.map((item) => (
              <Link href="/browse" className="recent-board-card" key={item.id}>
                <span
                  className={`recent-board-icon ${item.kind} item-photo-thumb`}
                >
                  <ItemPhoto compact title={item.title} />
                </span>
                <span className="recent-board-copy">
                  <small>
                    {item.number} <i>·</i>{" "}
                    {item.kind === "lost" ? "Lost case" : "Found evidence"}
                  </small>
                  <strong>{item.title}</strong>
                  <span>
                    <MapPin size={12} /> {item.zone}
                  </span>
                </span>
                <ArrowUpRight className="recent-board-arrow" size={15} />
              </Link>
            ))}
          </div>
        </section>

        <section
          className="trust-feature-section"
          aria-labelledby="trust-features-title"
        >
          <div className="trust-feature-heading">
            <div>
              <div className="section-kicker">A THOUGHTFUL WAY HOME</div>
              <h2 id="trust-features-title">
                A better ending, built into every step.
              </h2>
            </div>
            <p>
              CaseFile connects the right clues while keeping personal details
              out of public view.
            </p>
          </div>
          <div className="trust-feature-grid">
            <article className="trust-feature-card">
              <span className="trust-feature-icon">
                <EyeOff size={19} />
              </span>
              <small>01 · PRIVATE BY DEFAULT</small>
              <h3>Show the item, protect the person.</h3>
              <p>
                Public files keep personal descriptions and owner-only clues
                private, so a match can’t be claimed from a photo alone.
              </p>
            </article>
            <article className="trust-feature-card feature-highlight">
              <span className="trust-feature-icon">
                <Fingerprint size={19} />
              </span>
              <small>02 · CLUES CONNECT</small>
              <h3>AI helps the right files meet.</h3>
              <p>
                CaseFile compares item details, photos, campus zones, and
                timing, then shows why a Lead surfaced for review.
              </p>
            </article>
            <article className="trust-feature-card">
              <span className="trust-feature-icon">
                <ShieldCheck size={19} />
              </span>
              <small>03 · SAFE HANDOVER</small>
              <h3>Only the owner can close the case.</h3>
              <p>
                Private verification happens before the desk issues a temporary
                pickup code for the real-world return.
              </p>
            </article>
          </div>
          <div className="detective-cta">
            <span className="detective-cta-icon">
              <Bot size={18} />
            </span>
            <span>
              <strong>Have a question about campus activity?</strong>
              <small>
                Ask the detective to check recent files or public campus
                information.
              </small>
            </span>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new Event("casefile:open-ai"))
              }
            >
              Ask CaseFile AI <ArrowUpRight size={15} />
            </button>
          </div>
        </section>

        <section className="workspace-grid">
          <div className="files-section">
            <div className="section-heading">
              <div>
                <div className="section-kicker">YOUR INVESTIGATIONS</div>
                <h2>
                  Case files <span className="count-pill">03</span>
                </h2>
              </div>
              <Link href="/cases" className="text-link">
                View all files <ArrowUpRight size={15} />
              </Link>
            </div>
            <div className="files-grid">
              {CASE_FILES.slice(0, 3).map((file) => (
                <CaseFileCard file={file} key={file.id} />
              ))}
            </div>
            <Link href="/report/lost" className="new-file-tile">
              <span>
                <Plus size={17} />
              </span>
              <strong>Open a new case file</strong>
              <small>Give our agents a new mystery to solve</small>
              <ArrowRight size={16} />
            </Link>
          </div>
          <DetectiveNotebook />
        </section>
        <RecoveryWalkthrough />
      </main>
      <footer className="site-footer">
        <Link href="/" className="footer-brand">
          casefile<span>.</span>
        </Link>
        <span>Built for the things that find their way home.</span>
        <span>© 2026 CASEFILE CAMPUS</span>
      </footer>
    </div>
  );
}
