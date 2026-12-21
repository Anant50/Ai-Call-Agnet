"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail, X } from "lucide-react";
import { useApp } from "./AppContext";

export function SignInModal() {
  const { signInOpen, setSignInOpen, signIn } = useApp();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!signInOpen) return null;

  const handleGoogle = async () => {
    setSubmitting(true);
    try {
      await signIn("demo@voxdeskk.ai", "google");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      await signIn(email.trim(), "magic-link");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={() => setSignInOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="signin-title"
        className="relative w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setSignInOpen(false)}
          aria-label="Close sign in dialog"
          className="absolute top-4 right-4 rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="text-center">
          <h2 id="signin-title" className="text-xl font-bold text-zinc-900">
            Sign In
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-zinc-500">
            Sign in to create, save, and evaluate AI-powered voice scenarios.
          </p>
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={handleGoogle}
          className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-sm font-medium text-zinc-800 transition hover:bg-zinc-100 disabled:opacity-60"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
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
          Sign in with Google (Instant Demo)
        </button>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-zinc-200" />
          <span className="text-[11px] tracking-wider text-zinc-400">
            OR USING EMAIL
          </span>
          <div className="h-px flex-1 bg-zinc-200" />
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3">
          <label className="block text-xs font-medium text-zinc-700">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-zinc-200 bg-white py-2.5 pr-3 pl-9 text-xs text-zinc-900 outline-none focus:border-[#0070f3] focus:ring-2 focus:ring-[#0070f3]/20"
            />
          </div>
          <button
            type="submit"
            disabled={!email.trim() || submitting}
            className="w-full rounded-lg bg-[#0070f3] py-2.5 text-xs font-semibold text-white transition hover:bg-[#005cc5] disabled:cursor-not-allowed disabled:bg-blue-300"
          >
            {submitting ? "Signing in..." : "Send sign-in link"}
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-zinc-500">
          By continuing, you agree to our{" "}
          <Link href="/terms" onClick={() => setSignInOpen(false)} className="underline hover:text-zinc-800">
            Terms
          </Link>
          ,{" "}
          <Link href="/terms#acceptable-use" onClick={() => setSignInOpen(false)} className="underline hover:text-zinc-800">
            Acceptable Use Policy
          </Link>
          , and{" "}
          <Link href="/privacy-policy" onClick={() => setSignInOpen(false)} className="underline hover:text-zinc-800">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
