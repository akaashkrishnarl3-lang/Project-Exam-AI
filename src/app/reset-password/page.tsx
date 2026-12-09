"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Lock, Loader2 } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { Alert, BrandMark, Button, Card, Input } from "@/components/ui/primitives";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to reset password.");
      }
      setSuccess(data.message);
      setTimeout(() => router.push("/login"), 1500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to reset password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-md p-7 sm:p-8">
      <div className="text-center mb-6">
        <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-tight">
          Choose a new password
        </h1>
        <p className="text-ink-muted text-sm mt-1">
          Enter a new password for your Achievex account
        </p>
      </div>

      {!token && (
        <Alert variant="warning" className="mb-4">
          Missing password reset token. Request a new link from the Forgot Password page.
        </Alert>
      )}
      {error && (
        <Alert variant="error" className="mb-4">
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" className="mb-4">
          {success}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="reset-password" className="block text-xs font-medium text-ink mb-1.5">
            New Password
          </label>
          <div className="relative">
            <Lock
              className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              id="reset-password"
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
          <label htmlFor="reset-confirm" className="block text-xs font-medium text-ink mb-1.5">
            Confirm Password
          </label>
          <div className="relative">
            <Lock
              className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              id="reset-confirm"
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter password"
              className="pl-10"
            />
          </div>
        </div>

        <Button type="submit" disabled={loading || !token} size="lg" className="w-full">
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <span>Update Password</span>
          )}
        </Button>
      </form>

      <div className="mt-6 text-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to sign in</span>
        </Link>
      </div>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-app text-ink flex flex-col justify-between px-4 py-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="focus-ring rounded-lg p-1">
          <BrandMark />
        </Link>
        <ThemeToggle compact />
      </div>

      <main className="flex-1 flex flex-col justify-center items-center py-8">
        <Suspense fallback={<div className="w-full max-w-md h-80 surface-card animate-pulse" />}>
          <ResetPasswordForm />
        </Suspense>
      </main>

      <div className="text-center text-xs text-ink-muted">
        Achievex • Learn Smarter. Prepare Better. Achieve More.
      </div>
    </div>
  );
}
