"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Loader2 } from "lucide-react";
import ThemeToggle from "@/components/ThemeToggle";
import { Alert, BrandMark, Button, Card, Input } from "@/components/ui/primitives";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfoMessage("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Request failed");
      }
      setInfoMessage(data.message);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to process request.");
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
              Reset your password
            </h1>
            <p className="text-ink-muted text-sm mt-1">
              Enter your registered email address to request a reset
            </p>
          </div>

          {error && (
            <Alert variant="error" className="mb-4">
              {error}
            </Alert>
          )}
          {infoMessage && (
            <Alert variant="info" className="mb-4">
              {infoMessage}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-xs font-medium text-ink mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <Input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                  className="pl-10"
                />
              </div>
            </div>

            <Button type="submit" disabled={loading} size="lg" className="w-full">
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <span>Send Reset Instructions</span>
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
      </main>

      <div className="text-center text-xs text-ink-muted">
        Achievex • Learn Smarter. Prepare Better. Achieve More.
      </div>
    </div>
  );
}
