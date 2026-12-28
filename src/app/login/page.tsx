"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient as createBrowserClient } from "@supabase/supabase-js";

const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) {
        setError(error.message);
      } else {
        setMessage("Check your email for the confirmation link.");
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setError(error.message);
      } else {
        setMessage("Signed in. Redirecting...");
        window.location.href = "/";
      }
    }
    setLoading(false);
  }

  return (
    <main className="max-w-md mx-auto p-6 bg-bg text-ink min-h-screen flex flex-col justify-center">
      <div className="bg-card border-2 border-ink rounded-card p-6 shadow-card">
        <h1 className="text-2xl font-bold mb-2">Comet</h1>
        <p className="text-dim mb-6">Sign in to save your projects and CLAUDE.md files.</p>

        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setMode("signin")}
            className={`flex-1 py-2 rounded-full border-2 border-ink font-bold text-sm ${
              mode === "signin" ? "bg-pop text-white" : "bg-bg text-ink"
            }`}
          >
            Sign In
          </button>
          <button
            onClick={() => setMode("signup")}
            className={`flex-1 py-2 rounded-full border-2 border-ink font-bold text-sm ${
              mode === "signup" ? "bg-pop text-white" : "bg-bg text-ink"
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-bg border-2 border-ink rounded px-3 py-2 text-sm"
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-bg border-2 border-ink rounded px-3 py-2 text-sm"
              placeholder="At least 6 characters"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-pop text-white font-bold py-2 rounded-full border-2 border-ink disabled:opacity-50"
          >
            {loading ? "Loading..." : mode === "signin" ? "Sign In" : "Sign Up"}
          </button>
        </form>

        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
        {message && <p className="mt-3 text-sm text-green-600">{message}</p>}
      </div>

      <p className="mt-4 text-center text-xs text-dim">
        <Link href="/" className="text-pop hover:underline">← Back to Comet</Link>
      </p>
    </main>
  );
}
