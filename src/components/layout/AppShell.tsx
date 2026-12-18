"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { BarChart3, Camera, Compass, Info, LogIn, Wrench } from "lucide-react";
import { cn } from "@/lib/utils";
import { SIMULATION_DISCLOSURES } from "@/config/constants";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: Compass },
  { href: "/buyer", label: "Request Part", icon: Wrench },
  { href: "/supplier/onboard", label: "Scan Register", icon: Camera },
  { href: "/supplier", label: "Supplier Alerts", icon: Wrench },
  { href: "/dashboard", label: "Impact", icon: BarChart3 },
] as const;

function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/buyer") return pathname === "/buyer" || pathname.startsWith("/buyer/");
  return pathname === href;
}

function DesktopNavLinks() {
  const pathname = usePathname();
  return (
    <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
      {NAV_ITEMS.map((item) => {
        const active = isNavActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative z-0 rounded-md px-3.5 py-2 text-sm font-medium transition-colors duration-200",
              active ? "text-white" : "text-slate-600 hover:text-slate-900"
            )}
          >
            {active && (
              <motion.span
                layoutId="desktop-nav-pill"
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                className="absolute inset-0 rounded-md bg-slate-900 -z-10"
              />
            )}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function MobileNavLinks() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white md:hidden"
    >
      <div className="grid grid-cols-5 h-15">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors duration-200",
                active ? "text-amber-700" : "text-slate-500"
              )}
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-indicator"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute top-0 inset-x-3 h-0.5 rounded-full bg-amber-700"
                />
              )}
              <Icon className="h-4 w-4" strokeWidth={1.75} />
              <span className="truncate max-w-[72px]">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-20 md:pb-0">
      <div className="border-b border-amber-200 bg-amber-50/80 px-4 py-1.5 text-xs sm:text-sm text-amber-900">
        <div className="mx-auto flex max-w-6xl items-center gap-2">
          <Info className="h-4 w-4 shrink-0 text-amber-700" strokeWidth={1.75} />
          <p className="truncate">
            {SIMULATION_DISCLOSURES.demoDataNotice} {SIMULATION_DISCLOSURES.alertsAndRiderNotice}
          </p>
        </div>
      </div>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 gap-3">
          <Link href="/" className="flex items-center gap-2.5 text-slate-900 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/spindlegrid-mark.png"
              alt="SpindleGrid mark"
              className="h-8 w-8 object-contain"
            />
            <span className="text-base font-semibold tracking-tight">SpindleGrid</span>
            <span className="hidden lg:inline-block rounded border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-600">
              Nagpur MIDC
            </span>
          </Link>

          <Suspense fallback={<div className="hidden md:block h-9 w-96" />}>
            <DesktopNavLinks />
          </Suspense>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              <LogIn className="h-4 w-4" />
              <span>Sign In</span>
            </Link>
            <Link
              href="/buyer"
              className="hidden sm:inline-flex rounded-md bg-amber-700 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-800"
            >
              Post Need
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <Suspense fallback={null}>
        <MobileNavLinks />
      </Suspense>
    </div>
  );
}
