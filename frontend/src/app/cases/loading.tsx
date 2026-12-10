import { SiteHeader } from "@/components/site-header";

export default function CasesLoading() {
  return (
    <div className="app-shell">
      <SiteHeader />
      <main
        className="workspace-page loading-page"
        aria-busy="true"
        aria-label="Loading case files"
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
        <div className="loading-files">
          <i />
          <i />
          <i />
        </div>
      </main>
    </div>
  );
}
