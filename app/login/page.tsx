"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const field =
  "h-11 w-full rounded-md border border-rule bg-white px-3 text-sm outline-none focus:border-ink focus-visible:ring-2 focus-visible:ring-ink/20";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (err) setError(err.message);
    else router.push("/");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-xs flex-col justify-center px-5">
      <h1 className="text-2xl font-semibold tracking-tight">Study Log</h1>
      <p className="mb-8 mt-1 text-graphite">Sign in to log your sessions.</p>
      <form onSubmit={handleLogin} className="space-y-3">
        <input
          type="email"
          aria-label="Email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={field}
          required
        />
        <input
          type="password"
          aria-label="Password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={field}
          required
        />
        {error && <p className="text-sm text-red-700">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="h-11 w-full rounded-md bg-ink text-sm font-medium text-chalk disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}