"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ImagePlus, LockKeyhole, MapPin, ShieldCheck, Sparkles, X } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { getBearerToken } from "@/lib/firebase";

type ReportWizardProps = { kind: "lost" | "found" };
type Draft = { title: string; category: string; zone: string; when: string; description: string; privateDetails: string; heldAtDesk: boolean };
type FiledReport = { case_number: string };

const EMPTY_DRAFT: Draft = { title: "", category: "Electronics", zone: "Main Library", when: "", description: "", privateDetails: "", heldAtDesk: false };
const STEPS = ["The item", "Where & when", "A few details"];

function toLocalDateTime(value: Date): string {
  const offset = value.getTimezoneOffset();
  return new Date(value.getTime() - offset * 60_000).toISOString().slice(0, 16);
}

export function ReportWizard({ kind }: ReportWizardProps) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [photo, setPhoto] = useState<string | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [photoName, setPhotoName] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [filedReport, setFiledReport] = useState<FiledReport | null>(null);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const isLost = kind === "lost";
  const update = (field: keyof Draft, value: string | boolean) => setDraft((current) => ({ ...current, [field]: value }));

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo);
  }, [photo]);

  function choosePhoto(file?: File) {
    if (!file) return;
    if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type) || file.size > 5 * 1024 * 1024) {
      setError("Choose a JPG, PNG or WebP image under 5 MB.");
      return;
    }
    setError("");
    setPhoto(URL.createObjectURL(file));
    setSelectedPhoto(file);
    setPhotoName(file.name);
  }

  async function submitReport() {
    setError("");
    if (draft.title.trim().length < 3 || draft.description.trim().length < 10) {
      setError("Add an item name and a few words to help us recognize it.");
      setStep(0);
      return;
    }
    if (!isLost && !selectedPhoto) {
      setError("Add a photo so the owner can recognize their item.");
      setStep(0);
      return;
    }
    const reportedAt = new Date(draft.when);
    if (!draft.when || Number.isNaN(reportedAt.getTime()) || reportedAt.getTime() > Date.now()) {
      setError("Choose a valid time in the past.");
      setStep(1);
      return;
    }
    const payload = new FormData();
    payload.set("title", draft.title.trim());
    payload.set("user_description", draft.description.trim());
    payload.set("category", draft.category);
    payload.set("zone_id", draft.zone.toLowerCase().replaceAll(" ", "-"));
    payload.set("location_note", draft.zone);
    payload.set("private_details", draft.privateDetails);
    payload.set("held_at_desk", String(draft.heldAtDesk));
    if (isLost) {
      payload.set("lost_from", new Date(reportedAt.getTime() - 60 * 60 * 1000).toISOString());
      payload.set("lost_to", new Date(reportedAt.getTime() + 60 * 60 * 1000).toISOString());
    } else payload.set("found_at", reportedAt.toISOString());
    if (selectedPhoto) payload.append("photo", selectedPhoto);
    setIsSubmitting(true);
    try {
      const endpoint = isLost ? "/cases" : "/evidence";
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1"}${endpoint}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${await getBearerToken()}` },
        body: payload,
      });
      if (!response.ok) {
        setError("We couldn’t file this report. Check your details and try again.");
        return;
      }
      const result = await response.json() as FiledReport;
      setFiledReport(result);
      setSubmitted(true);
    } catch {
      setError("We couldn’t reach the case service. Your report hasn’t been filed; please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="app-shell"><SiteHeader /><main className="success-wrap"><div className="success-card"><div className="success-mark"><Check size={26} /></div><div className="section-kicker">REPORT FILED</div><h1>Your case is<br /><em>on the board.</em></h1><p>Your report is safely filed. We’ll let you know when a Lead turns up.</p><div className="success-number">{filedReport?.case_number ?? (isLost ? "CASE" : "EVD")} <span>· JUST NOW</span></div><Link href="/cases" className="button button-amber">View my case files <ArrowRight size={16} /></Link></div></main></div>
    );
  }

  return (
    <div className="app-shell"><SiteHeader />
      <main className="report-layout">
        <div className="report-back"><Link href="/"><ArrowLeft size={15} /> Back to overview</Link><span>STEP {step + 1} OF 3</span></div>
        <div className="report-grid">
          <section className="report-main">
            <div className="section-kicker">{isLost ? "OPEN A CASE" : "LOG NEW EVIDENCE"} · CAMPUS LOST &amp; FOUND</div>
            <h1>{isLost ? "Let’s look for" : "You found"}<br /><em>{isLost ? "what’s missing." : "something important."}</em></h1>
            <p className="report-lead">{isLost ? "Every little detail gives our agents another clue." : "A quick report helps the right thing find its way home."}</p>
            <div className="stepper" aria-label="Report progress">{STEPS.map((label, index) => <div className={`stepper-step ${index === step ? "active" : ""} ${index < step ? "done" : ""}`} key={label}><span>{index < step ? <Check size={13} /> : `0${index + 1}`}</span><small>{label}</small></div>)}</div>
            {step === 0 && <div className="form-card"><div className="form-heading"><span className="form-step-number">01</span><div><h2>First, the basics</h2><p>What should our team be looking for?</p></div></div>
              <label className="field-label" htmlFor="item-title">What is the item? <span>REQUIRED</span></label><input id="item-title" autoFocus required minLength={3} maxLength={100} className="text-input" placeholder="e.g. Black Sony headphones" value={draft.title} onChange={(event) => update("title", event.target.value)} />
              <label className="field-label" htmlFor="category">Category</label><select id="category" className="text-input select-input" value={draft.category} onChange={(event) => update("category", event.target.value)}>{["Electronics", "Bags & accessories", "Clothing", "Keys & cards", "Drinkware", "Books & stationery", "Other"].map((option) => <option key={option}>{option}</option>)}</select>
              <label className="field-label" htmlFor="description">What does it look like? <span>VISIBLE DETAILS</span></label><textarea id="description" rows={4} required minLength={10} maxLength={2000} className="text-input" placeholder="Color, brand, size, anything someone could spot from across the room…" value={draft.description} onChange={(event) => update("description", event.target.value)} />
              <div className="photo-section"><div><strong>Add a photo <span>{isLost ? "OPTIONAL" : "REQUIRED"}</span></strong><small>A picture can make all the difference.</small></div><input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => choosePhoto(event.target.files?.[0])} />{photo ? <button type="button" className="photo-preview" onClick={() => { setPhoto(null); setSelectedPhoto(null); setPhotoName(""); }}><img src={photo} alt="Selected item preview" /><span>{photoName}</span><X size={15} /></button> : <button type="button" className="upload-button" onClick={() => fileRef.current?.click()}><ImagePlus size={16} /> Add photo</button>}</div>
              <div className="form-actions"><span>We never show private details publicly.</span><button type="button" onClick={() => { setError(""); setStep(1); }} className="button button-dark">Continue <ArrowRight size={15} /></button></div>
            </div>}
            {step === 1 && <div className="form-card"><div className="form-heading"><span className="form-step-number">02</span><div><h2>Place &amp; time</h2><p>A good lead starts with knowing where to look.</p></div></div>
              <label className="field-label" htmlFor="zone">Where was it last seen? <span>ZONE</span></label><select id="zone" className="text-input select-input" value={draft.zone} onChange={(event) => update("zone", event.target.value)}>{["Main Library", "Science Block", "Administration Block", "Student Centre", "Central Auditorium", "Sports Complex", "North Hostel", "South Hostel", "East Gate"].map((zone) => <option key={zone}>{zone}</option>)}</select>
              <label className="field-label" htmlFor="when">When did you {isLost ? "last have it?" : "find it?"}</label><input id="when" type="datetime-local" required max={toLocalDateTime(new Date())} className="text-input" value={draft.when} onChange={(event) => update("when", event.target.value)} />
              {!isLost && <label className="desk-toggle"><input type="checkbox" checked={draft.heldAtDesk} onChange={(event) => update("heldAtDesk", event.target.checked)} /><span><strong>I’ve already handed it to the campus desk</strong><small>We’ll let the owner know where to collect it.</small></span></label>}
              <div className="map-preview"><span className="map-lines" /><span className="map-pin"><MapPin size={17} /></span><span className="map-label">{draft.zone}<small>CAMPUS ZONE SELECTED</small></span></div>
              <div className="form-actions"><button type="button" className="button button-quiet" onClick={() => setStep(0)}><ArrowLeft size={15} /> Back</button><button type="button" onClick={() => setStep(2)} className="button button-dark">Continue <ArrowRight size={15} /></button></div>
            </div>}
            {step === 2 && <div className="form-card"><div className="form-heading"><span className="form-step-number">03</span><div><h2>One last thing</h2><p>Private details can prove this belongs to you.</p></div></div>
              <div className="privacy-callout"><LockKeyhole size={17} /><span><strong>Only used to verify ownership.</strong><small>These details are encrypted and never appear in public listings or photos.</small></span><ShieldCheck size={17} /></div>
              <label className="field-label" htmlFor="private-details">Anything only the owner would know? <span>PRIVATE</span></label><textarea id="private-details" rows={4} className="text-input" placeholder="A sticker under the ear cup, a scratch near the hinge, what was inside…" value={draft.privateDetails} onChange={(event) => update("privateDetails", event.target.value)} />
              <div className="review-slip"><div className="review-icon">{isLost ? "⌕" : "✦"}</div><div><small>READY TO FILE</small><strong>{draft.title || (isLost ? "Your missing item" : "Found item")}</strong><span>{draft.category} · {draft.zone}</span></div><span className="review-agent"><Sparkles size={13} /> AGENTS ON STANDBY</span></div>
              {error && <p role="alert" className="form-error">{error}</p>}
              <div className="form-actions"><button type="button" className="button button-quiet" onClick={() => setStep(1)} disabled={isSubmitting}><ArrowLeft size={15} /> Back</button><button type="button" onClick={() => void submitReport()} className="button button-amber" disabled={isSubmitting}>{isSubmitting ? "Filing report…" : `File my ${isLost ? "Case" : "Evidence"}`} {!isSubmitting && <ArrowRight size={15} />}</button></div>
            </div>}
            {error && step !== 2 && <p role="alert" className="form-error">{error}</p>}
          </section>
          <aside className="report-aside"><div className="aside-label"><span className="live-dot" /> WHAT HAPPENS NEXT</div><div className="aside-steps"><div><span className="aside-step-icon"><Sparkles size={16} /></span><span><strong>Agents get to work</strong><small>They compare your details with new Evidence across campus.</small></span></div><div><span className="aside-step-icon"><MapPin size={16} /></span><span><strong>Leads come to you</strong><small>We’ll notify you when something looks like a match.</small></span></div><div><span className="aside-step-icon"><ShieldCheck size={16} /></span><span><strong>You verify, safely</strong><small>Only the real owner can answer the final questions.</small></span></div></div><div className="aside-quote"><span>“</span><p>My water bottle was back in my hands before my next class.</p><small>RHEA · CLASS OF ’27</small><div className="quote-stars">★★★★★</div></div><p className="report-assurance"><LockKeyhole size={13} /> Your private details stay between you and the verification team.</p></aside>
        </div>
      </main>
    </div>
  );
}
