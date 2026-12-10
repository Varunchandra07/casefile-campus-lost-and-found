"use client";

import { useState } from "react";
import {
  ArrowRight,
  Check,
  Fingerprint,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ItemPhoto } from "@/components/item-photo";
import { SAMPLE_PUBLIC_ITEMS } from "@/lib/public-board-data";

const steps = [
  {
    label: "Report it",
    title: "Start with the missing piece.",
    detail: "Add a photo, a campus zone, and a few details you remember.",
  },
  {
    label: "Connect the clues",
    title: "See why a lead surfaced.",
    detail:
      "CaseFile compares appearance, details, place, and time across reports.",
  },
  {
    label: "Prove it’s yours",
    title: "Keep the private clue private.",
    detail:
      "Only the possible owner sees the secret question used to confirm a match.",
  },
  {
    label: "Pick it up safely",
    title: "Close the loop at the desk.",
    detail:
      "A one-time pickup code is shared after the owner passes verification.",
  },
];

const lostItem = SAMPLE_PUBLIC_ITEMS.find(
  (item) => item.number === "CASE-0001",
)!;
const foundItem = SAMPLE_PUBLIC_ITEMS.find(
  (item) => item.number === "EVD-0001",
)!;

export function RecoveryWalkthrough() {
  const [activeStep, setActiveStep] = useState(0);
  const step = steps[activeStep];

  return (
    <section
      className="recovery-walkthrough"
      aria-labelledby="recovery-walkthrough-title"
    >
      <div className="recovery-walkthrough-heading">
        <div>
          <span className="section-kicker">FROM FIRST CLUE TO SAFE RETURN</span>
          <h2 id="recovery-walkthrough-title">Every step has a reason.</h2>
        </div>
        <p>
          Explore a sample campus match and see how CaseFile protects the owner
          at each handoff.
        </p>
      </div>
      <div className="recovery-walkthrough-grid">
        <div
          className="recovery-step-list"
          role="tablist"
          aria-label="Case recovery steps"
          aria-orientation="vertical"
        >
          {steps.map((item, index) => (
            <button
              className={`recovery-step${activeStep === index ? " is-active" : ""}`}
              type="button"
              role="tab"
              id={`recovery-step-${index}`}
              aria-selected={activeStep === index}
              aria-controls="recovery-step-panel"
              key={item.label}
              onClick={() => setActiveStep(index)}
            >
              <span className="recovery-step-number">
                {activeStep > index ? <Check size={13} /> : `0${index + 1}`}
              </span>
              <span>
                <strong>{item.label}</strong>
                <small>{item.detail}</small>
              </span>
              <ArrowRight size={15} />
            </button>
          ))}
        </div>
        <article
          className="recovery-preview-panel"
          id="recovery-step-panel"
          role="tabpanel"
          aria-labelledby={`recovery-step-${activeStep}`}
        >
          <div className="recovery-preview-topline">
            <span>
              <i /> SAMPLE CASE · {lostItem.number}
            </span>
            <small>STEP 0{activeStep + 1} / 04</small>
          </div>
          <h3>{step.title}</h3>
          <p className="recovery-preview-detail">{step.detail}</p>
          {activeStep < 2 ? (
            <div className="recovery-match-pair">
              {[lostItem, foundItem].map((item) => (
                <div className="recovery-item-photo" key={item.id}>
                  <ItemPhoto compact title={item.title} />
                  <span>
                    {item.kind === "lost" ? "LOST CASE" : "FOUND EVIDENCE"}
                  </span>
                  <strong>{item.title}</strong>
                </div>
              ))}
              {activeStep === 1 && (
                <div className="recovery-match-score">
                  <Sparkles size={13} />
                  <b>93%</b>
                  <small>lead score</small>
                </div>
              )}
            </div>
          ) : activeStep === 2 ? (
            <div className="recovery-private-clue">
              <span>
                <LockKeyhole size={16} />
              </span>
              <div>
                <small>PRIVATE OWNERSHIP CHECK</small>
                <strong>What unique mark is on the case?</strong>
                <p>
                  Visible only to the claimant. Never shown on the public board.
                </p>
              </div>
              <ShieldCheck size={17} />
            </div>
          ) : (
            <div className="recovery-handover-card">
              <span>
                <MapPin size={16} />
              </span>
              <div>
                <small>SAFE CAMPUS HANDOVER</small>
                <strong>Meet the lost-and-found desk</strong>
                <p>One-time pickup code issued after verification</p>
              </div>
              <span className="handover-code">••••</span>
            </div>
          )}
          <div
            className="recovery-signal-row"
            aria-label="Signals used for a match"
          >
            <span>
              <Sparkles size={12} /> Visual <b>92%</b>
            </span>
            <span>
              <Fingerprint size={12} /> Details <b>100%</b>
            </span>
            <span>
              <MapPin size={12} /> Zone <b>100%</b>
            </span>
            <span>
              <Check size={12} /> Time <b>100%</b>
            </span>
          </div>
        </article>
      </div>
    </section>
  );
}
