"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  LocateFixed,
  LockKeyhole,
  MapPin,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { getBearerToken } from "@/lib/firebase";
import { REPORT_DEMO_PRESETS } from "@/lib/report-demo-data";

type ReportWizardProps = { kind: "lost" | "found" };
type Draft = {
  title: string;
  category: string;
  zone: string;
  locationNote: string;
  when: string;
  description: string;
  privateDetails: string;
  heldAtDesk: boolean;
};
type FiledReport = { case_number: string };
type GpsCoordinates = { latitude: number; longitude: number };

const CATEGORIES = [
  "Electronics",
  "Bags & accessories",
  "Clothing",
  "Keys & cards",
  "Drinkware",
  "Books & stationery",
  "Other",
];

const ZONES = [
  "Main Library",
  "Science Block",
  "Administration Block",
  "Student Centre",
  "Central Auditorium",
  "Sports Complex",
  "North Hostel",
  "South Hostel",
  "East Gate",
];

const SEED_DATASET_ENABLED = process.env.NEXT_PUBLIC_SEED_DATASET === "true";
const EMPTY_DRAFT: Draft = {
  title: "",
  category: CATEGORIES[0],
  zone: ZONES[0],
  locationNote: "",
  when: "",
  description: "",
  privateDetails: "",
  heldAtDesk: false,
};

function toLocalDateTime(value: Date): string {
  const offset = value.getTimezoneOffset();
  return new Date(value.getTime() - offset * 60_000)
    .toISOString()
    .slice(0, 16);
}

function formatCoordinates(coordinates: GpsCoordinates): string {
  return `${coordinates.latitude.toFixed(4)}, ${coordinates.longitude.toFixed(4)}`;
}

export function ReportWizard({ kind }: ReportWizardProps) {
  const [draft, setDraft] = useState<Draft>(() => ({
    ...EMPTY_DRAFT,
    when: toLocalDateTime(new Date()),
  }));
  const [photo, setPhoto] = useState<string | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [photoName, setPhotoName] = useState("");
  const [gps, setGps] = useState<GpsCoordinates | null>(null);
  const [gpsPending, setGpsPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [filedReport, setFiledReport] = useState<FiledReport | null>(null);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const isLost = kind === "lost";

  const update = (field: keyof Draft, value: string | boolean) =>
    setDraft((current) => ({ ...current, [field]: value }));

  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );

  function choosePhoto(file?: File) {
    if (!file) return;
    if (
      !new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setError("Choose a JPG, PNG or WebP image under 5 MB.");
      return;
    }
    setError("");
    setPhoto(URL.createObjectURL(file));
    setSelectedPhoto(file);
    setPhotoName(file.name);
  }

  function useCurrentLocation() {
    if (!("geolocation" in navigator)) {
      setError("Location is not available in this browser.");
      return;
    }
    setGpsPending(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGps({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setGpsPending(false);
      },
      () => {
        setError("Location was unavailable. Choose a campus zone instead.");
        setGpsPending(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  function fillDemo(presetId: string) {
    const preset = REPORT_DEMO_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setDraft((current) => ({
      ...current,
      title: preset.title,
      category: preset.category,
      zone: preset.zone,
      locationNote: preset.locationNote,
      when: toLocalDateTime(new Date(Date.now() - preset.minutesAgo * 60_000)),
      description: preset.description,
      privateDetails: preset.privateDetails,
      heldAtDesk: preset.heldAtDesk,
    }));
    setGps(null);
    setError("");
  }

  async function submitReport() {
    setError("");
    if (draft.title.trim().length < 3 || draft.description.trim().length < 10) {
      setError("Add an item name and a few details to help us recognize it.");
      return;
    }
    if (!isLost && !selectedPhoto) {
      setError("Add a photo so the owner can recognize the found item.");
      return;
    }
    const reportedAt = new Date(draft.when);
    if (
      !draft.when ||
      Number.isNaN(reportedAt.getTime()) ||
      reportedAt.getTime() > Date.now()
    ) {
      setError("Choose a valid time in the past.");
      return;
    }

    const payload = new FormData();
    payload.set("title", draft.title.trim());
    payload.set("user_description", draft.description.trim());
    payload.set("category", draft.category);
    payload.set("zone_id", draft.zone.toLowerCase().replaceAll(" ", "-"));
    payload.set(
      "location_note",
      [draft.locationNote.trim() || draft.zone, gps && `GPS ${formatCoordinates(gps)}`]
        .filter(Boolean)
        .join(" · "),
    );
    payload.set("private_details", draft.privateDetails.trim());
    payload.set("held_at_desk", String(draft.heldAtDesk));
    if (isLost) {
      payload.set(
        "lost_from",
        new Date(reportedAt.getTime() - 60 * 60 * 1000).toISOString(),
      );
      payload.set(
        "lost_to",
        new Date(reportedAt.getTime() + 60 * 60 * 1000).toISOString(),
      );
    } else {
      payload.set("found_at", reportedAt.toISOString());
    }
    if (selectedPhoto) payload.append("photo", selectedPhoto);

    setIsSubmitting(true);
    try {
      const endpoint = isLost ? "/cases" : "/evidence";
      const apiBase = (
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1"
      ).replace(/\/$/, "");
      const response = await fetch(`${apiBase}${endpoint}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${await getBearerToken()}` },
        body: payload,
      });
      if (!response.ok) {
        setError("We couldn’t file this report. Check the details and try again.");
        return;
      }
      setFiledReport((await response.json()) as FiledReport);
      setSubmitted(true);
    } catch {
      setError(
        "We couldn’t reach the case service. Your report hasn’t been filed; please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="app-shell report-app-shell">
        <SiteHeader />
        <main className="success-wrap report-success-wrap">
          <div className="success-card report-success-card">
            <div className="success-mark"><Check size={26} /></div>
            <div className="section-kicker">REPORT FILED</div>
            <h1>Your case is<br /><em>on the board.</em></h1>
            <p>Your report is safely filed. We’ll let you know when a Lead turns up.</p>
            <div className="success-number">
              {filedReport?.case_number ?? (isLost ? "CASE" : "EVD")} <span>· JUST NOW</span>
            </div>
            <Link href="/cases" className="button button-amber">
              View my case files <ArrowRight size={16} />
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell report-app-shell">
      <SiteHeader />
      <main className="report-layout report-dark">
        <div className="report-content">
          <Link href="/" className="report-back-link">
            <ArrowLeft size={15} /> Back to overview
          </Link>
          <header className="report-intro">
            <div className="report-step-label">STEP 1 · REPORT</div>
            <h1>Report an item</h1>
            <p>
              Share a photo and a few details. Our AI checks it against existing
              reports by look, place, and time.
            </p>
            <nav className="report-kind-toggle" aria-label="Report type">
              <Link href="/report/lost" aria-current={isLost ? "page" : undefined}>
                I lost something
              </Link>
              <Link href="/report/found" aria-current={!isLost ? "page" : undefined}>
                I found something
              </Link>
            </nav>
          </header>

          {SEED_DATASET_ENABLED && (
            <section className="report-demo-panel" aria-label="Demo report examples">
              <div className="report-demo-copy">
                <Sparkles size={16} aria-hidden="true" />
                <span><strong>Quick demo fill</strong><small>Populate a realistic report in one click.</small></span>
              </div>
              <div className="report-demo-actions">
                {REPORT_DEMO_PRESETS.map((preset) => (
                  <button key={preset.id} type="button" onClick={() => fillDemo(preset.id)}>
                    {preset.buttonLabel}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="report-form-panel" aria-label="Report details">
            <div className="report-photo-field">
              <label htmlFor="item-photo">Photo {isLost ? "(optional)" : "(required)"}</label>
              <input
                id="item-photo"
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={(event) => choosePhoto(event.target.files?.[0])}
              />
              {photo ? (
                <div className="report-photo-preview">
                  <img src={photo} alt="Selected item preview" />
                  <span>{photoName}</span>
                  <button
                    type="button"
                    aria-label="Remove selected photo"
                    onClick={() => {
                      setPhoto(null);
                      setSelectedPhoto(null);
                      setPhotoName("");
                      if (fileRef.current) fileRef.current.value = "";
                    }}
                  ><X size={16} /></button>
                </div>
              ) : (
                <div
                  className="report-photo-dropzone"
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    choosePhoto(event.dataTransfer.files[0]);
                  }}
                >
                  <span className="report-photo-icon"><Camera size={19} /></span>
                  <strong>Drop a photo — AI reads colour, brand &amp; marks</strong>
                  <small>PNG, JPG or WebP · automatically resized for fast upload</small>
                  <button type="button" onClick={() => fileRef.current?.click()}>
                    <Upload size={14} /> Choose a photo
                  </button>
                </div>
              )}
            </div>

            <div className="report-fields-grid">
              <label className="report-field" htmlFor="item-title">
                <span>What is it? <b>*</b></span>
                <input
                  id="item-title"
                  required
                  minLength={3}
                  maxLength={100}
                  value={draft.title}
                  onChange={(event) => update("title", event.target.value)}
                  placeholder="e.g., Matte black Sony headphones in a zip case"
                />
              </label>
              <label className="report-field" htmlFor="category">
                <span>Category <b>*</b></span>
                <select id="category" required value={draft.category} onChange={(event) => update("category", event.target.value)}>
                  {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                </select>
              </label>
              <label className="report-field" htmlFor="zone">
                <span>Where <b>*</b></span>
                <div className="report-zone-control">
                  <select id="zone" required value={draft.zone} onChange={(event) => update("zone", event.target.value)}>
                    {ZONES.map((zone) => <option key={zone}>{zone}</option>)}
                  </select>
                  <button type="button" onClick={useCurrentLocation} disabled={gpsPending}>
                    <LocateFixed size={14} /> {gpsPending ? "Locating" : "GPS"}
                  </button>
                </div>
              </label>
              <label className="report-field" htmlFor="when">
                <span>When <b>*</b></span>
                <input
                  id="when"
                  type="datetime-local"
                  required
                  max={toLocalDateTime(new Date())}
                  value={draft.when}
                  onChange={(event) => update("when", event.target.value)}
                />
              </label>
              <label className="report-field report-field-wide" htmlFor="spot">
                <span>Exact spot or landmark <b>*</b></span>
                <input
                  id="spot"
                  required
                  maxLength={160}
                  value={draft.locationNote}
                  onChange={(event) => update("locationNote", event.target.value)}
                  placeholder="Building, entrance, classroom, or nearby landmark"
                />
              </label>
            </div>

            {gps && (
              <div className="report-gps-note">
                <MapPin size={14} />
                <span>GPS coordinates · {formatCoordinates(gps)}</span>
                <small>Shared only with the private case service.</small>
              </div>
            )}

            <label className="report-field report-field-block" htmlFor="description">
              <span>Description <b>*</b></span>
              <textarea
                id="description"
                rows={4}
                required
                minLength={10}
                maxLength={2000}
                value={draft.description}
                onChange={(event) => update("description", event.target.value)}
                placeholder="Describe colour, brand, visible wear, and what happened…"
              />
            </label>

            <div className="report-private-detail">
              <label className="report-field report-field-block" htmlFor="private-details">
                <span><LockKeyhole size={14} /> A private detail only you’d know</span>
                <input
                  id="private-details"
                  value={draft.privateDetails}
                  onChange={(event) => update("privateDetails", event.target.value)}
                  placeholder="e.g., Engraved initials, lockscreen wallpaper, or an item inside"
                />
              </label>
              <small>Kept off public listings and used only for the ownership check.</small>
            </div>

            {!isLost && (
              <label className="report-desk-toggle">
                <input type="checkbox" checked={draft.heldAtDesk} onChange={(event) => update("heldAtDesk", event.target.checked)} />
                <span>Already handed it to the campus desk</span>
              </label>
            )}

            <p className="report-account-note">
              <LockKeyhole size={13} /> Your signed-in college account is attached to the case for updates.
            </p>
            {error && <p role="alert" className="report-form-error">{error}</p>}
            <button type="button" className="report-submit-button" onClick={() => void submitReport()} disabled={isSubmitting}>
              {isSubmitting ? "Sending report…" : "Report & find matches"}
              {!isSubmitting && <ArrowRight size={17} />}
            </button>
          </section>

          {SEED_DATASET_ENABLED && (
            <footer className="report-seed-footer">Demo dataset</footer>
          )}
        </div>
      </main>
    </div>
  );
}
