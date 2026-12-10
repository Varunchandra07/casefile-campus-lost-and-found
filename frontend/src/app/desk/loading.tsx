import { SiteHeader } from "@/components/site-header";

export default function DeskLoading() {
  return (
    <div className="app-shell">
      <SiteHeader />
      <main
        className="desk-page loading-page"
        aria-busy="true"
        aria-label="Loading desk workspace"
      >
        <div className="loading-heading">
          <span />
          <i />
          <b />
        </div>
        <div className="loading-metrics">
          <i />
          <i />
          <i />
        </div>
        <div className="loading-detail-grid">
          <i />
          <i />
        </div>
      </main>
    </div>
  );
}
