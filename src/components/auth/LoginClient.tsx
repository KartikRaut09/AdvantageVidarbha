"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, Mail, ShieldCheck } from "lucide-react";
import { SpindleLoader } from "@/components/ui/SpindleLoader";
import { DotGrid } from "@/components/react-bits/DotGrid";
import SplitText from "@/components/SplitText";
import { getPublicEnv } from "@/config/env";
import { getSupabaseBrowserClient } from "@/server/supabase/clients";
import { cn } from "@/lib/utils";

type LoginPhase = "form" | "verifying";

const VERIFY_STEPS = [
  "Verifying credentials",
  "Linking Vidarbha MIDC workspace",
  "Preparing live dispatch console",
] as const;

function GoogleLogo() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function LoginClient() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpNotice, setDemoOtpNotice] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [phase, setPhase] = useState<LoginPhase>("form");
  const [activeStep, setActiveStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (phase !== "verifying") return;

    const step1 = setTimeout(() => setActiveStep(1), 950);
    const step2 = setTimeout(() => setActiveStep(2), 1950);
    const redirectTimer = setTimeout(() => {
      router.push("/buyer");
    }, 3000);

    return () => {
      clearTimeout(step1);
      clearTimeout(step2);
      clearTimeout(redirectTimer);
    };
  }, [phase, router]);

  function storeSignedInUser(userLabel: string) {
    try {
      window.localStorage.setItem("spindlegrid_user", userLabel);
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }

  function startEmailVerificationLoader(userLabel: string) {
    setActiveStep(0);
    setPhase("verifying");
    storeSignedInUser(userLabel);
  }

  async function handleGoogleLogin() {
    setError(null);
    const demoMode = getPublicEnv().NEXT_PUBLIC_DEMO_MODE;
    const supabase = getSupabaseBrowserClient();
    if (supabase && !demoMode) {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/buyer` },
      });
      if (oauthErr) {
        setError(oauthErr.message);
        return;
      }
      return;
    }
    storeSignedInUser("google-demo@midc-nagpur.in");
    router.push("/buyer");
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Enter a valid work or store email.");
      return;
    }

    if (!otpSent) {
      const supabase = getSupabaseBrowserClient();
      const demoMode = getPublicEnv().NEXT_PUBLIC_DEMO_MODE;
      if (supabase) {
        const { error: otpErr } = await supabase.auth.signInWithOtp({ email: trimmed });
        if (otpErr) {
          if (!demoMode) {
            setError(otpErr.message);
            return;
          }
          setDemoOtpNotice("Demo verification active — enter any 4–6 digit code.");
        }
      }
      setOtpSent(true);
      return;
    }

    if (otpCode.trim().length < 4) {
      setError("Enter the 4–6 digit verification code.");
      return;
    }

    if (!demoOtpNotice) {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { error: verifyErr } = await supabase.auth.verifyOtp({
          email: trimmed,
          token: otpCode.trim(),
          type: "email",
        });
        if (verifyErr && !getPublicEnv().NEXT_PUBLIC_DEMO_MODE) {
          setError(verifyErr.message);
          return;
        }
      }
    }

    startEmailVerificationLoader(trimmed);
  }

  return (
    <div className="relative min-h-[calc(100vh-6rem)] flex items-center justify-center px-4 py-10 overflow-hidden">
      <DotGrid />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 120, damping: 24 }}
        className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 sm:p-8 shadow-xs"
      >
        <AnimatePresence mode="wait">
          {phase === "form" ? (
            <motion.div
              key="login-form"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="space-y-6"
            >
              <div className="space-y-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/spindlegrid-logo.png"
                  alt="SpindleGrid"
                  className="h-9 w-auto object-contain"
                />
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700">
                  <span className="h-2 w-2 rounded-full bg-amber-600" />
                  Nagpur MIDC & MIHAN Access
                </div>
                <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
                  <SplitText
                    text="Sign in to SpindleGrid"
                    tag="span"
                    splitType="words"
                    textAlign="left"
                    trigger="load"
                    delay={25}
                    duration={0.55}
                  />
                </h1>
                <p className="text-base text-slate-600">
                  Dispatch spare parts or confirm store stock.
                </p>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={handleGoogleLogin}
                className="w-full flex items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-base font-medium text-slate-800 transition-colors hover:bg-slate-50"
              >
                <GoogleLogo />
                Continue with Google
              </motion.button>

              <div className="relative flex items-center">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-xs font-medium text-slate-400">or email</span>
                <div className="flex-1 border-t border-slate-200" />
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-sm font-medium text-slate-700 mb-1.5">
                    Work Email
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      id="login-email"
                      type="email"
                      required
                      disabled={otpSent}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="engineer@factory-hingna.in"
                      className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-base text-slate-900 focus:border-amber-600 focus:outline-none disabled:bg-slate-50"
                    />
                  </div>
                </div>

                <AnimatePresence>
                  {otpSent && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="space-y-1.5 overflow-hidden"
                    >
                      <div className="flex items-center justify-between">
                        <label htmlFor="login-otp" className="text-sm font-medium text-slate-700">
                          Verification Code
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setOtpSent(false);
                            setDemoOtpNotice(null);
                            setOtpCode("");
                          }}
                          className="text-xs font-medium text-amber-800 hover:underline"
                        >
                          Change email
                        </button>
                      </div>
                      {demoOtpNotice && (
                        <p className="text-xs text-amber-800">{demoOtpNotice}</p>
                      )}
                      <input
                        id="login-otp"
                        type="text"
                        inputMode="numeric"
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="Enter 6-digit code (e.g. 202701)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-base tracking-widest text-slate-900 focus:border-amber-600 focus:outline-none"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>

                {error && (
                  <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                    {error}
                  </p>
                )}

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.985 }}
                  className="w-full rounded-lg bg-amber-700 px-4 py-3 text-base font-medium text-white transition-colors hover:bg-amber-800"
                >
                  {otpSent ? "Verify & Sign In" : "Send Verification Code"}
                </motion.button>
              </form>
            </motion.div>
          ) : (
            <motion.div
              key="login-loader"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="py-4 space-y-6 text-center"
            >
              <div className="mx-auto flex justify-center">
                <SpindleLoader size="lg" />
              </div>

              <div className="space-y-1">
                <h2 className="text-xl font-semibold text-slate-900">Email Verified</h2>
                <p className="text-sm text-slate-500 font-mono truncate">{email}</p>
              </div>

              <div className="space-y-2">
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <motion.div
                    initial={{ width: "0%" }}
                    animate={{ width: "100%" }}
                    transition={{ duration: 2.9, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full bg-amber-700"
                  />
                </div>
                <p className="text-xs font-mono text-slate-500 tabular-nums">
                  Signing in (3s)...
                </p>
              </div>

              <div className="space-y-2 text-left rounded-xl border border-slate-200 bg-slate-50 p-4">
                {VERIFY_STEPS.map((label, idx) => {
                  const done = idx < activeStep;
                  const current = idx === activeStep;
                  return (
                    <motion.div
                      key={label}
                      initial={{ opacity: 0.4 }}
                      animate={{ opacity: done || current ? 1 : 0.45 }}
                      className={cn(
                        "flex items-center gap-2.5 text-sm",
                        done
                          ? "text-emerald-800 font-medium"
                          : current
                            ? "text-slate-900 font-medium"
                            : "text-slate-500"
                      )}
                    >
                      {done ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                      ) : (
                        <ShieldCheck
                          className={cn(
                            "h-4 w-4 shrink-0",
                            current ? "text-amber-700" : "text-slate-400"
                          )}
                        />
                      )}
                      <span>{label}</span>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
