import { Suspense } from "react";
import { RegisterOnboardClient } from "@/components/supplier/RegisterOnboardClient";
import { SpindleLoader } from "@/components/ui/SpindleLoader";
import { listSuppliers } from "@/server/repositories/store";

async function SupplierOnboardContent() {
  const suppliers = await listSuppliers();
  return <RegisterOnboardClient suppliers={suppliers} />;
}

export default function SupplierOnboardPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 flex justify-center">
          <SpindleLoader size="md" label="Loading register scanner..." />
        </div>
      }
    >
      <SupplierOnboardContent />
    </Suspense>
  );
}
