"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  Check,
  Clock3,
  FileSearch,
  KeyRound,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { CaseFileCard } from "@/components/case-file-card";
import { HeroScene } from "@/components/hero-scene";
import { MetricCard } from "@/components/metric-card";
import { SiteHeader } from "@/components/site-header";
import { DetectiveNotebook } from "@/components/detective-notebook";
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

function RecentItemIcon({ category }: { category: string }) {
  const normalized = category.toLowerCase();
  if (normalized.includes("wallet")) return <Wallet size={24} />;
  if (normalized.includes("key")) return <KeyRound size={24} />;
  if (normalized.includes("electronic")) return <Sparkles size={24} />;
  return <BriefcaseBusiness size={24} />;
}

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
                <span className={`recent-board-icon ${item.kind}`}>
                  <RecentItemIcon category={item.category} />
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
        <section className="how-strip">
          <span>HOW IT WORKS</span>
          <div>
            <b>01</b> Report the missing piece
          </div>
          <ArrowRight size={14} />
          <div>
            <b>02</b> Agents connect the clues
          </div>
          <ArrowRight size={14} />
          <div>
            <b>03</b> Verify, collect, close the case
          </div>
          <MapPin size={15} className="how-pin" />
        </section>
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
