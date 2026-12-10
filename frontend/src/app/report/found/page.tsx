import { ReportWizard } from "@/components/report-wizard";
import { AuthGate } from "@/components/auth-gate";

export default function FoundReportPage() {
  return (
    <AuthGate>
      <ReportWizard kind="found" />
    </AuthGate>
  );
}
