import { Suspense } from "react";
import { SupplierConsoleClient } from "@/components/supplier/SupplierConsoleClient";
import { SpindleLoader } from "@/components/ui/SpindleLoader";
import { listSuppliers } from "@/server/repositories/store";

async function SupplierContent() {
  const suppliers = await listSuppliers();
  return <SupplierConsoleClient suppliers={suppliers} />;
}

export default function SupplierPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 flex justify-center">
          <SpindleLoader size="md" label="Loading supplier alerts..." />
        </div>
      }
    >
      <SupplierContent />
    </Suspense>
  );
}
