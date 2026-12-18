"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface SpindleLoaderProps {
  size?: "sm" | "md" | "lg";
  label?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: { box: "h-4 w-4", img: "h-4 w-4", ring: false, duration: 1.6 },
  md: { box: "h-10 w-10", img: "h-7 w-7", ring: true, duration: 2.2 },
  lg: { box: "h-20 w-20", img: "h-14 w-14", ring: true, duration: 2.8 },
} as const;

export function SpindleLoader({ size = "md", label, className }: SpindleLoaderProps) {
  const cfg = SIZE_MAP[size];

  const mark = (
    <span className={cn("relative inline-flex items-center justify-center shrink-0", cfg.box)}>
      {cfg.ring && (
        <motion.span
          aria-hidden="true"
          animate={{ rotate: -360 }}
          transition={{ repeat: Infinity, duration: cfg.duration * 1.15, ease: "linear" }}
          className="absolute inset-0 rounded-full border-2 border-dashed border-amber-600/80"
        />
      )}
      <motion.img
        src="/brand/spindlegrid-mark.png"
        alt={label ?? "Loading"}
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: cfg.duration, ease: "linear" }}
        className={cn("object-contain", cfg.img)}
      />
    </span>
  );

  if (!label) return mark;

  return (
    <div className={cn("inline-flex items-center gap-3 text-sm text-slate-600", className)}>
      {mark}
      <span>{label}</span>
    </div>
  );
}
