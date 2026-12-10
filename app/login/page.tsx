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
    <div className="min-h-screen bg-white arch-grid-bg flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-1.5">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg border border-zinc-900 flex items-center justify-center bg-white">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                className="w-5 h-5 text-zinc-900"
              >
                <path d="M3 10.5L12 3l9 7.5V21H3V10.5z" />
                <path d="M9 21v-6h6v6" />
              </svg>
            </span>
            <span className="text-xl font-semibold tracking-tight text-zinc-900">
              Ghor Planner{" "}
              <span className="text-xs font-semibold text-[#14532d] bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded-md align-middle">
                V2
              </span>
            </span>
          </Link>
          <p className="text-sm text-zinc-500">
            ঘর প্ল্যানার • Realistic 3D Bangladeshi House Planner
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-xl bg-zinc-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setErrorMsg(null);
              setInfoMsg(null);
            }}
            className={`py-2 text-sm font-medium rounded-lg transition-all cursor-pointer ${
              mode === "login"
                ? "bg-white text-zinc-900 shadow-xs"
                : "text-zinc-600 hover:text-zinc-900"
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
                ? "bg-white text-zinc-900 shadow-xs"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            Sign up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-sm font-medium text-zinc-800"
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
              className="w-full min-h-11 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-sm font-medium text-zinc-800"
              >
                Password
              </label>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-xs font-medium text-[#14532d] hover:underline cursor-pointer"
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
              className="w-full min-h-11 rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none"
            />
          </div>

          {wakingUp && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-700">
              Taking a moment to wake up, please wait...
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex items-center justify-between gap-2">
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
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-11 rounded-xl bg-[#14532d] hover:bg-[#166534] disabled:opacity-60 text-white font-medium text-sm py-2.5 px-4 transition-colors cursor-pointer"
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
