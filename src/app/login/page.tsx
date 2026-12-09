"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Lock, Mail, Loader2 } from "lucide-react";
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

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Login failed");
      }

      router.push("/dashboard");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid credentials");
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
              Welcome back
            </h1>
            <p className="text-ink-muted text-sm mt-1">
              Sign in to your Achievex learning workspace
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
            mode="login"
            label="Continue with Google"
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
              <label htmlFor="login-email" className="block text-xs font-medium text-ink mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  id="login-email"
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
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="login-password" className="block text-xs font-medium text-ink">
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-brand hover:underline font-medium"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-10"
                />
              </div>
            </div>

            <Button type="submit" disabled={loading} size="lg" className="w-full">
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </Button>
          </form>

          <p className="text-center text-xs text-ink-muted mt-6">
            Don&apos;t have an account yet?{" "}
            <Link href="/signup" className="text-brand hover:underline font-medium">
              Create an account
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
