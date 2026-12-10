import { SiteHeader } from "@/components/site-header";

export default function CaseDetailLoading() {
  return (
    <div className="app-shell">
      <SiteHeader />
      <main
        className="detail-page loading-page"
        aria-busy="true"
        aria-label="Loading case detail"
      >
        <div className="loading-heading">
          <span />
          <i />
          <b />
        </div>
        <div className="loading-detail-grid">
          <i />
          <i />
        </div>
      </main>
    </div>
  );
}
