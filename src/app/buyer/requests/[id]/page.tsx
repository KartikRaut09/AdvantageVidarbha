import { Suspense } from "react";
import { RequestTrackerClient } from "@/components/buyer/RequestTrackerClient";
import { SpindleLoader } from "@/components/ui/SpindleLoader";

async function RequestTrackerContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <RequestTrackerClient requestId={id} />;
}

export default function BuyerRequestTrackerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-4 py-12 flex justify-center">
          <SpindleLoader size="md" label="Loading live tracker..." />
        </div>
      }
    >
      <RequestTrackerContent params={params} />
    </Suspense>
  );
}
