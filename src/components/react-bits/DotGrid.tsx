interface DotGridProps {
  className?: string;
}

export function DotGrid({ className = "" }: DotGridProps) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 opacity-60 ${className}`}
      style={{
        backgroundImage: "radial-gradient(#cbd5e1 1px, transparent 1px)",
        backgroundSize: "20px 20px",
      }}
    />
  );
}
