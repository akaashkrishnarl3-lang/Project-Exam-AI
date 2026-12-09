"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { Alert, BrandMark, Card } from "@/components/ui/primitives";

function AuthErrorContent() {
  const searchParams = useSearchParams();
  const errorMessage =
    searchParams.get("error") ||
    "Authentication could not be completed. Please try signing in again.";

  return (
    <Card className="w-full max-w-md p-7 sm:p-8 space-y-5">
      <div className="text-center">
        <h1 className="text-xl font-semibold text-ink tracking-tight">Authentication Error</h1>
        <p className="text-sm text-ink-muted mt-1">We could not verify your sign-in session.</p>
      </div>

      <Alert variant="error">{errorMessage}</Alert>

      <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
        <Link
          href="/login"
          className="w-full sm:flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium achievex-gradient achievex-gradient-hover text-white transition-all focus-ring"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Sign In</span>
        </Link>

        <Link
          href="/signup"
          className="w-full sm:flex-1 inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium bg-surface-secondary hover:bg-line text-ink border border-line transition-colors focus-ring"
        >
          Create Account
        </Link>
      </div>
    </Card>
  );
}

export default function AuthErrorPage() {
  return (
    <div className="min-h-screen bg-app text-ink flex flex-col justify-between px-4 py-6">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <Link href="/" className="focus-ring rounded-lg p-1">
          <BrandMark />
        </Link>
        <ThemeToggle compact />
      </div>

      <main className="flex-1 flex flex-col justify-center items-center py-8">
        <Suspense fallback={<div className="w-full max-w-md h-64 surface-card animate-pulse" />}>
          <AuthErrorContent />
        </Suspense>
      </main>

      <div className="text-center text-xs text-ink-muted">
        Achievex • Learn Smarter. Prepare Better. Achieve More.
      </div>
    </div>
  );
}
