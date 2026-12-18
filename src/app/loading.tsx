import { SpindleLoader } from "@/components/ui/SpindleLoader";

export default function GlobalLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 flex items-center justify-center">
      <SpindleLoader size="md" label="Loading SpindleGrid..." />
    </div>
  );
}
