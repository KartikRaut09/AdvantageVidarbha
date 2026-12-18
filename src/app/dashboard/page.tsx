import { Suspense } from "react";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { SpindleLoader } from "@/components/ui/SpindleLoader";
import { getImpactDashboardSnapshot } from "@/server/services/matching-service";

async function DashboardContent() {
  const snapshot = await getImpactDashboardSnapshot();
  return <DashboardClient initialData={snapshot} />;
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 flex justify-center">
          <SpindleLoader size="md" label="Computing cluster metrics..." />
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}
