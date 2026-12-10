"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ArrowUpRight, Check, Clock3, MapPin, Plus, ShieldCheck, Sparkles } from "lucide-react";
import { CaseFileCard } from "@/components/case-file-card";
import { HeroScene } from "@/components/hero-scene";
import { MetricCard } from "@/components/metric-card";
import { SiteHeader } from "@/components/site-header";
import { DetectiveNotebook } from "@/components/detective-notebook";
import { CASE_FILES } from "@/lib/mock-data";

export function HomeDashboard() {
  const reduceMotion = useReducedMotion();
  return (
    <div className="app-shell">
      <SiteHeader />
      <main>
        <section className="hero-panel">
          <div className="hero-copy">
            <div className="eyebrow"><span className="live-dot" /> CAMPUS LOST &amp; FOUND · DEMO CAMPUS</div>
            <motion.h1 initial={reduceMotion ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
              Lost something?<br /><span>Let’s find its way</span><br />back to you.
            </motion.h1>
            <p className="hero-description">Your campus has a new detective. Tell us what went missing, and our agents will follow every clue.</p>
            <div className="hero-actions">
              <Link href="/report/lost" className="button button-amber">Report something lost <ArrowRight size={16} /></Link>
              <Link href="/report/found" className="button button-quiet"><Plus size={17} /> I found something</Link>
            </div>
            <div className="trust-line"><ShieldCheck size={15} /><span>Your private details stay private</span><span className="trust-divider" /> <span>Always free for campus</span></div>
          </div>
          <HeroScene />
          <div className="hero-side-note"><span>01</span><span className="side-line" /><span>THE MISSING<br />PIECE</span></div>
        </section>

        <section className="metrics-row" aria-label="Sample campus recovery metrics">
          <MetricCard icon={Check} label="Items reunited" value="1,284" delta="↑ 18 this week" />
          <MetricCard icon={Clock3} label="Average return time" value="6.4 hrs" delta="↓ 22% this month" tone="amber" />
          <MetricCard icon={Sparkles} label="Active investigations" value="38" delta="12 strong leads" tone="blue" />
          <div className="campus-pill"><span className="campus-avatars"><i>J</i><i>M</i><i>A</i><b>+8</b></span><span><strong>Your campus community</strong><small>working together</small></span></div>
        </section>

        <section className="workspace-grid">
          <div className="files-section">
            <div className="section-heading">
              <div><div className="section-kicker">YOUR INVESTIGATIONS</div><h2>Case files <span className="count-pill">03</span></h2></div>
              <Link href="/cases" className="text-link">View all files <ArrowUpRight size={15} /></Link>
            </div>
            <div className="files-grid">{CASE_FILES.slice(0, 3).map((file) => <CaseFileCard file={file} key={file.id} />)}</div>
            <Link href="/report/lost" className="new-file-tile"><span><Plus size={17} /></span><strong>Open a new case file</strong><small>Give our agents a new mystery to solve</small><ArrowRight size={16} /></Link>
          </div>
          <DetectiveNotebook />
        </section>
        <section className="how-strip"><span>HOW IT WORKS</span><div><b>01</b> Report the missing piece</div><ArrowRight size={14} /><div><b>02</b> Agents connect the clues</div><ArrowRight size={14} /><div><b>03</b> Verify, collect, close the case</div><MapPin size={15} className="how-pin" /></section>
      </main>
      <footer className="site-footer"><Link href="/" className="footer-brand">casefile<span>.</span></Link><span>Built for the things that find their way home.</span><span>© 2026 CASEFILE CAMPUS</span></footer>
    </div>
  );
}
