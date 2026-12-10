import { ReportWizard } from "@/components/report-wizard";
import { AuthGate } from "@/components/auth-gate";

export default function LostReportPage() {
  return (
    <AuthGate>
      <ReportWizard kind="lost" />
    </AuthGate>
  );
}
