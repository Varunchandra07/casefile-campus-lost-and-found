import type { LucideIcon } from "lucide-react";

type MetricCardProps = {
  icon: LucideIcon;
  label: string;
  value: string;
  delta: string;
  tone?: "green" | "amber" | "blue";
};

export function MetricCard({ icon: Icon, label, value, delta, tone = "green" }: MetricCardProps) {
  return (
    <article className="metric-card">
      <div className={`metric-icon ${tone}`}><Icon size={17} /></div>
      <div className="metric-copy"><span>{label}</span><strong>{value}</strong></div>
      <span className="metric-delta">{delta}</span>
    </article>
  );
}
