"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { ThemeControls } from "@/components/ThemeControls";
import { getFirebaseAuth } from "@/lib/firebase/config";
import { withFirebaseRetry } from "@/lib/firebase/retry";

function friendlyAuthError(err: unknown): string {
  const code =
    err && typeof err === "object" && "code" in err
      ? String((err as { code: string }).code)
      : "";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password") {
    return "Incorrect email or password.";
  }
  if (code === "auth/user-not-found") {
    return "No account found with this email.";
  }
  if (code === "auth/email-already-in-use") {
    return "An account with this email already exists. Try logging in.";
  }
  if (code === "auth/weak-password") {
    return "Password must be at least 6 characters.";
  }
  if (code === "auth/unauthorized-domain") {
    return "This domain is not authorized yet in Firebase Console → Authentication → Settings → Authorized domains.";
  }
  return err instanceof Error
    ? err.message
    : "Taking a moment to wake up, please wait...";
}

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [wakingUp, setWakingUp] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user) {
        router.replace("/dashboard");
      }
    });
    return () => unsub();
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    setWakingUp(false);

    try {
      const auth = getFirebaseAuth();
      const trimmedEmail = email.trim();

      await withFirebaseRetry(
        async () => {
          if (mode === "login") {
            return await signInWithEmailAndPassword(auth, trimmedEmail, password);
          }
          return await createUserWithEmailAndPassword(
            auth,
            trimmedEmail,
            password
          );
        },
        {
          retries: 2,
          onRetry: (attempt, err) => {
            const code =
              err && typeof err === "object" && "code" in err
                ? String((err as { code: string }).code)
                : "";
            if (code !== "auth/network-request-failed") {
              throw err;
            }
            if (attempt >= 1) setWakingUp(true);
          },
        }
      );

      router.push("/dashboard");
    } catch (err) {
      setErrorMsg(friendlyAuthError(err));
      setLoading(false);
      setWakingUp(false);
    }
  }

  async function handleForgotPassword() {
    setErrorMsg(null);
    setInfoMsg(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg("Enter your email first to receive a password reset link.");
      return;
    }
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), trimmedEmail);
      setInfoMsg("Password reset email sent! Check your inbox (and spam folder).");
    } catch (err) {
      setErrorMsg(friendlyAuthError(err));
    }
  }

  return (
    <div className="relative min-h-screen bg-glass-mesh flex flex-col items-center justify-center p-4 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-emerald-400/20 dark:bg-emerald-500/15 blur-3xl animate-pulse"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-teal-400/20 dark:bg-teal-500/15 blur-3xl animate-pulse"
      />

      <div className="fixed top-3 right-3 z-20">
        <ThemeControls />
      </div>

      <div className="glass-strong animate-glass-in relative z-10 w-full max-w-md rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1.5">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="glass-subtle w-9 h-9 rounded-xl flex items-center justify-center">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                className="w-5 h-5 text-zinc-900 dark:text-zinc-100"
              >
                <path d="M3 10.5L12 3l9 7.5V21H3V10.5z" />
                <path d="M9 21v-6h6v6" />
              </svg>
            </span>
            <span className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
              Ghor Planner{" "}
              <span className="text-xs font-semibold text-[#14532d] dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.5 rounded-md align-middle">
                V2
              </span>
            </span>
          </Link>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            ঘর প্ল্যানার • Realistic 3D Bangladeshi House Planner
          </p>
        </div>

        <div className="glass-subtle grid grid-cols-2 rounded-xl p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
              mode === "login"
                ? "btn-accent-gradient"
                : "text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
              mode === "signup"
                ? "btn-accent-gradient"
                : "text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white"
            }`}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="glass-input w-full min-h-11 rounded-xl px-3.5 py-2.5 text-sm placeholder:text-zinc-400"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
              >
                Password
              </label>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-medium text-[#14532d] dark:text-emerald-400 hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="glass-input w-full min-h-11 rounded-xl px-3.5 py-2.5 text-sm placeholder:text-zinc-400"
            />
          </div>

          {wakingUp && (
            <div className="glass-subtle rounded-xl px-3.5 py-2.5 text-xs text-zinc-700 dark:text-zinc-200">
              Taking a moment to wake up, please wait...
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-300/70 bg-red-50/85 dark:bg-red-950/70 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-200 flex items-center justify-between gap-2">
              <span>{errorMsg}</span>
              <button
                type="submit"
                className="shrink-0 font-medium underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {infoMsg && (
            <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-900 dark:text-emerald-200">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-accent-gradient w-full min-h-11 rounded-xl disabled:opacity-60 font-medium text-sm py-2.5 px-4 cursor-pointer"
          >
            {loading
              ? mode === "login"
                ? "Logging in..."
                : "Creating account..."
              : mode === "login"
              ? "Log in"
              : "Create account"}
          </button>
        </form>
      </div>
    </div>
  );
}
