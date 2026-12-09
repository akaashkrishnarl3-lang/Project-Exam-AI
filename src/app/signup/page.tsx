"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Lock, Mail, User, Clock, Loader2 } from "lucide-react";
import GoogleAuthButton from "@/components/GoogleAuthButton";
import ThemeToggle from "@/components/ThemeToggle";
import { Alert, BrandMark, Button, Card, Input } from "@/components/ui/primitives";

function OAuthErrorBanner({ localError }: { localError: string }) {
  const searchParams = useSearchParams();
  const displayError = localError || searchParams.get("error") || "";
  if (!displayError) return null;

  return (
    <Alert variant="error" className="mb-5">
      {displayError}
    </Alert>
  );
}

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [studyHours, setStudyHours] = useState("2.5");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, studyHours }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Registration failed");
      }

      router.push("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Registration error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-app text-ink flex flex-col justify-between px-4 py-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="focus-ring rounded-lg p-1">
          <BrandMark />
        </Link>
        <ThemeToggle compact />
      </div>

      <main className="flex-1 flex flex-col justify-center items-center py-8">
        <Card className="w-full max-w-md p-7 sm:p-8">
          <div className="text-center mb-6">
            <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-tight">
              Create student account
            </h1>
            <p className="text-ink-muted text-sm mt-1">
              Start your personalized, adaptive study journey
            </p>
          </div>

          <Suspense
            fallback={
              error ? (
                <Alert variant="error" className="mb-5">
                  {error}
                </Alert>
              ) : null
            }
          >
            <OAuthErrorBanner localError={error} />
          </Suspense>

          <GoogleAuthButton
            mode="signup"
            label="Sign up with Google"
            disabled={loading}
          />

          <div className="flex items-center gap-3 my-5">
            <div className="h-px flex-1 bg-line" />
            <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider">
              OR
            </span>
            <div className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="signup-name" className="block text-xs font-medium text-ink mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  id="signup-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-email" className="block text-xs font-medium text-ink mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  id="signup-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-password" className="block text-xs font-medium text-ink mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  id="signup-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="signup-hours" className="block text-xs font-medium text-ink mb-1.5">
                Daily Study Capacity (Hours)
              </label>
              <div className="relative">
                <Clock
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  id="signup-hours"
                  type="number"
                  min="0.5"
                  max="12"
                  step="0.5"
                  value={studyHours}
                  onChange={(e) => setStudyHours(e.target.value)}
                  className="pl-10"
                />
              </div>
              <p className="text-[11px] text-ink-muted mt-1">
                Used by the adaptive planner to schedule daily revision blocks.
              </p>
            </div>

            <Button type="submit" disabled={loading} size="lg" className="w-full">
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <>
                  <span>Create Account</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </Button>
          </form>

          <p className="text-center text-xs text-ink-muted mt-6">
            Already registered?{" "}
            <Link href="/login" className="text-brand hover:underline font-medium">
              Sign in here
            </Link>
          </p>
        </Card>
      </main>

      <div className="text-center text-xs text-ink-muted">
        Achievex • Learn Smarter. Prepare Better. Achieve More.
      </div>
    </div>
  );
}
