"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Clock3, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { AuthGate } from "@/components/auth-gate";
import { getBearerToken } from "@/lib/firebase";
import { readApiError } from "@/lib/api";

type ClaimQuestion = { id: string; text: string };
type ClaimStart = {
  id: string;
  status: "pending" | "passed" | "failed" | "locked" | "flagged";
  questions: ClaimQuestion[];
  attempts_remaining: number;
  flag_reason: string | null;
  handover: Handover | null;
};
type Handover = { id: string; pickup_code: string; qr_code_base64: string; expires_at: string };
type AnswerResult = {
  claim_id: string;
  status: ClaimStart["status"];
  attempts_remaining: number;
  message: string;
  handover: Handover | null;
};

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";

function ClaimWorkspace() {
  const params = useParams<{ id: string }>();
  const leadId = params.id;
  const [claim, setClaim] = useState<ClaimStart | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function begin() {
      try {
        const token = await getBearerToken();
        const response = await fetch(`${API_BASE}/leads/${encodeURIComponent(leadId)}/claims`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) {
          throw new Error(await readApiError(
            response,
            "We could not complete this request.",
            "We could not complete this request. Please try again.",
          ));
        }
        const data = await response.json() as ClaimStart;
        if (active) {
          setClaim(data);
          setAnswers(Object.fromEntries(data.questions.map((question) => [question.id, ""])));
          if (data.handover) setResult({
            claim_id: data.id,
            status: data.status,
            attempts_remaining: data.attempts_remaining,
            message: "Ownership is verified. Your pickup details are ready.",
            handover: data.handover,
          });
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to open this Interrogation.");
      } finally {
        if (active) setLoading(false);
      }
    }
    if (leadId) void begin();
    return () => { active = false; };
  }, [leadId]);

  async function submitAnswers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!claim) return;
    setSubmitting(true);
    setError("");
    try {
      const token = await getBearerToken();
      const response = await fetch(`${API_BASE}/claims/${encodeURIComponent(claim.id)}/answers`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      if (!response.ok) {
        throw new Error(await readApiError(
          response,
          "We could not complete this request.",
          "We could not complete this request. Please try again.",
        ));
      }
      const data = await response.json() as AnswerResult;
      setResult(data);
      setClaim((current) => current ? { ...current, status: data.status, attempts_remaining: data.attempts_remaining } : current);
      if (data.status === "failed") setAnswers(Object.fromEntries(claim.questions.map((question) => [question.id, ""])));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "We could not submit those answers.");
    } finally {
      setSubmitting(false);
    }
  }

  const handover = result?.handover;
  return (
    <div className="app-shell"><SiteHeader /><main className="claim-page">
      <Link href="/cases" className="back-link"><ArrowLeft size={15} /> Back to my files</Link>
      <div className="claim-wrap">
        <section className="claim-intro">
          <span className="interrogation-mark"><Sparkles size={18} /></span>
          <div className="section-kicker">PRIVATE OWNER CHECK · CASEFILE INTERROGATION</div>
          <h1>A few private clues,<br /><em>then it can go home.</em></h1>
          <p>Answer from what you remember. Our verifier checks the private details attached to your Case; the finder never sees your answers.</p>
          <div className="privacy-callout"><LockKeyhole size={16} /><span><strong>Your answers stay private.</strong><small>They are checked securely and never shown to the finder or in the desk queue.</small></span><ShieldCheck size={16} /></div>
          <ol className="interrogation-steps"><li className="is-current"><i>01</i><span>Answer privately</span></li><li><i>02</i><span>Verify ownership</span></li><li><i>03</i><span>Collect at the desk</span></li></ol>
        </section>

        <section className="question-card" aria-live="polite">
          {loading && <div className="claim-state"><span className="loading-orbit" /><strong>Preparing your private questions</strong><small>The Verifier is opening the case file.</small></div>}
          {!loading && error && !claim && <div className="claim-state"><ShieldCheck size={22} /><strong>This Interrogation is unavailable</strong><p>{error}</p><Link href="/cases" className="button button-dark">Return to my files</Link></div>}
          {!loading && claim?.status === "flagged" && <div className="claim-state"><ShieldCheck size={22} /><strong>A desk officer will review this claim</strong><p>{claim.flag_reason ?? "This claim needs an additional review before questions can be shown."}</p></div>}
          {!loading && claim?.status === "passed" && !handover && <div className="claim-state"><Check size={24} /><strong>Ownership already verified</strong><p>Open this page again from your CaseFile to refresh the one-time handover details.</p></div>}
          {!loading && claim && claim.questions.length > 0 && !handover && claim.status !== "passed" && claim.status !== "locked" && claim.status !== "flagged" && <>
            <div className="question-heading"><span className="section-kicker">THREE QUESTIONS · {claim.attempts_remaining} {claim.attempts_remaining === 1 ? "ATTEMPT" : "ATTEMPTS"} LEFT</span><strong>What do you remember?</strong><small>Specific details help protect the rightful owner.</small></div>
            <form onSubmit={(event) => void submitAnswers(event)}>
              {claim.questions.map((question, index) => <label className="question-block" key={question.id}>
                <span><i>0{index + 1}</i>{question.text}</span>
                <textarea required minLength={1} maxLength={500} rows={3} placeholder="Write what you remember…" value={answers[question.id] ?? ""} onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))} />
              </label>)}
              {error && <p className="form-error" role="alert">{error}</p>}
              {result?.status === "failed" && <div className="claim-feedback" role="status"><strong>Not quite yet.</strong><span>{result.message}</span></div>}
              <button className="button button-amber submit-answers" type="submit" disabled={submitting || Object.values(answers).some((answer) => !answer.trim())}>{submitting ? "Checking your clues…" : "Submit private answers"} <ArrowRight size={15} /></button>
              <p className="claim-note"><ShieldCheck size={13} /> Answers are never shared with the finder.</p>
            </form>
          </>}
          {claim?.status === "locked" && !handover && <div className="claim-state"><Clock3 size={24} /><strong>This claim needs a second look</strong><p>{claim.flag_reason ?? "The desk team has been asked to review this claim."}</p><Link href="/cases" className="button button-dark">Back to my files</Link></div>}
          {handover && <div className="handover-ready" role="status">
            <div className="success-mark"><Check size={24} /></div>
            <div className="section-kicker">OWNERSHIP VERIFIED · CASE READY TO CLOSE</div>
            <h2>Your item is<br /><em>almost home.</em></h2>
            <p>{result?.message}</p>
            <div className="pickup-card"><small>YOUR ONE-TIME PICKUP CODE</small><strong>{handover.pickup_code.slice(0, 3)} · {handover.pickup_code.slice(3)}</strong><span>Show this code to a Desk Officer before it expires.</span><time><Clock3 size={13} /> Expires {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(handover.expires_at))}</time></div>
            <img className="handover-qr" alt="One-time secure handover QR code" src={`data:image/svg+xml;base64,${handover.qr_code_base64}`} />
            <p className="claim-note"><ShieldCheck size={13} /> Keep the code private. Only the campus desk can confirm the handover.</p>
            <Link href="/cases" className="button button-dark">Back to my files <ArrowRight size={15} /></Link>
          </div>}
        </section>
      </div>
    </main></div>
  );
}

export default function ClaimPage() {
  return <AuthGate><ClaimWorkspace /></AuthGate>;
}
