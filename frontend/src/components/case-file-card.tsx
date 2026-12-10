import Link from "next/link";
import { ArrowUpRight, Clock3, MapPin } from "lucide-react";

export type CaseFile = {
  id: string;
  number: string;
  title: string;
  type: "Case" | "Evidence";
  category: string;
  zone: string;
  when: string;
  status: "Investigating" | "New evidence" | "Awaiting pickup" | "Case closed";
  accent: "amber" | "blue" | "mint";
  icon: string;
  lead?: string;
};

export function CaseFileCard({ file }: { file: CaseFile }) {
  return (
    <Link href={`/cases/${file.id}`} className={`file-card ${file.accent}`}>
      <div className="file-topline">
        <span className="file-number">{file.number}</span>
        <span
          className={`status-label ${file.status === "Case closed" ? "is-closed" : file.status === "Awaiting pickup" ? "is-awaiting" : ""}`}
        >
          <i />
          {file.status}
        </span>
      </div>
      <div className="file-illustration" aria-hidden="true">
        <div className="item-orbit orbit-one" />
        <div className="item-orbit orbit-two" />
        <span className="item-emoji">{file.icon}</span>
        <span className="item-stamp">{file.type}</span>
      </div>
      <div className="file-content">
        <div className="file-category">
          {file.category} <span>·</span> {file.type}
        </div>
        <h3>{file.title}</h3>
        <div className="file-meta">
          <span>
            <MapPin size={13} />
            {file.zone}
          </span>
          <span>
            <Clock3 size={13} />
            {file.when}
          </span>
        </div>
        {file.lead && (
          <div className="lead-banner">
            <span className="lead-spark">✳</span>
            <span>
              <strong>Potential lead</strong>
              <small>{file.lead}</small>
            </span>
            <ArrowUpRight size={16} />
          </div>
        )}
      </div>
    </Link>
  );
}
