import Link from "next/link";
import { ArrowRight, Camera, CheckCircle2, Clock, MapPin, ShieldCheck, Wrench } from "lucide-react";
import { MotionCard } from "@/components/layout/MotionCard";
import { DotGrid } from "@/components/react-bits/DotGrid";
import SplitText from "@/components/SplitText";
import { INDUSTRIAL_CLUSTERS } from "@/config/constants";

const CORE_STEPS = [
  {
    step: "01",
    title: "30-second breakdown post",
    body: "Type, speak, or snap a nameplate. AI extracts part code, quantity, and urgency for your confirmation.",
  },
  {
    step: "02",
    title: "Paper register to live stock",
    body: "Upload handwritten registers or WhatsApp lists. Low-confidence rows highlight amber for human review.",
  },
  {
    step: "03",
    title: "Deterministic ranked alerts",
    body: "Code scores exact parts and verified substitutes on match (45%), distance (25%), trust (15%), freshness (15%).",
  },
  {
    step: "04",
    title: "First-yes-wins dispatch",
    body: "Nearby suppliers tap 'I Have It' once. First confirmation locks the order and logs downtime saved.",
  },
] as const;

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <DotGrid />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-sm font-medium text-slate-700">
              <span className="h-2 w-2 rounded-full bg-amber-600" />
              Junction 2027 · Missing Spare Part
            </div>

            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-slate-900 leading-[1.1]">
              <SplitText
                text="When a factory line stops, find the missing part 4 km away"
                tag="span"
                splitType="words"
                textAlign="left"
                trigger="load"
                delay={30}
                duration={0.7}
              />
            </h1>

            <p className="max-w-xl text-lg text-slate-600 leading-relaxed">
              Hyperlocal spare-parts dispatch across Hingna MIDC, Butibori, Kalmeshwar, and MIHAN.
              AI reads paper registers; code ranks matches; humans confirm.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <Link
                href="/buyer"
                className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-5 py-3 text-base font-medium text-white transition-colors hover:bg-amber-800"
              >
                <Wrench className="h-4 w-4" />
                Post a Breakdown Need
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/supplier/onboard"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-base font-medium text-slate-800 transition-colors hover:bg-slate-50"
              >
                <Camera className="h-4 w-4" />
                Scan Paper Register
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <MotionCard className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-600 animate-pulse" />
                  <span className="font-mono text-sm font-semibold text-slate-900">
                    6204-2RS · Qty 2 · Hingna MIDC
                  </span>
                </div>
                <span className="rounded bg-red-50 border border-red-200 px-2.5 py-0.5 font-mono text-xs text-red-800">
                  Line Down
                </span>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-slate-900">
                    Vidarbha Bearings & Drives
                  </span>
                  <span className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                    Exact · 96.4
                  </span>
                </div>
                <div className="flex flex-wrap gap-4 font-mono text-sm text-slate-600 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    0.46 km
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-4 w-4 text-slate-400" />
                    ~11 min
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    14 in stock
                  </span>
                </div>
              </div>

              <div className="rounded-lg border border-amber-200 bg-white p-4 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-slate-900">
                    Shree Ganesh Auto Ancillaries
                  </span>
                  <span className="rounded border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                    6204-ZZ Sub
                  </span>
                </div>
                <p className="text-sm text-amber-900">
                  Verify before installing: ZZ metal shield has lighter dust sealing than 2RS.
                </p>
              </div>

              <div className="flex items-center justify-between pt-1 text-sm text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-slate-400" />
                  Humans confirm every match
                </span>
                <Link href="/dashboard" className="font-medium text-amber-800 underline">
                  Impact
                </Link>
              </div>
            </MotionCard>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CORE_STEPS.map((item, idx) => (
            <MotionCard
              key={item.step}
              delay={idx * 0.06}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5"
            >
              <span className="font-mono text-sm font-semibold text-amber-800">{item.step}</span>
              <h2 className="text-base font-semibold text-slate-900">{item.title}</h2>
              <p className="text-sm text-slate-600 leading-relaxed">{item.body}</p>
            </MotionCard>
          ))}
        </div>

        <MotionCard className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Start in Hingna MIDC, Scale Across Vidarbha
              </h2>
              <p className="text-sm text-slate-600">
                Hingna pilot → Butibori & Kalmeshwar → MIHAN shared buffer pool
              </p>
            </div>
            <Link
              href="/supplier"
              className="text-sm font-medium text-amber-800 underline underline-offset-2"
            >
              Open Supplier Alerts
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Object.values(INDUSTRIAL_CLUSTERS).map((c) => (
              <div key={c.label} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="text-sm font-semibold text-slate-900">{c.label}</div>
                <div className="text-sm text-slate-600 mt-1">{c.description}</div>
              </div>
            ))}
          </div>
        </MotionCard>
      </section>
    </>
  );
}
