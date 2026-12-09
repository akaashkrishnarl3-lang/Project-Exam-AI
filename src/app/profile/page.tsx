"use client";

import { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import ThemeToggle from "@/components/ThemeToggle";
import { CheckCircle2, Cpu, RefreshCw, Save, SlidersHorizontal } from "lucide-react";
import { Alert, Badge, Button, Card, Input, PageHeader, Skeleton } from "@/components/ui/primitives";

interface ProviderStatusView {
  provider: "gemini" | "openai" | "local_nlp";
  displayName: string;
  configured: boolean;
  enabled: boolean;
  model: string;
  status:
    | "connected"
    | "available"
    | "disabled"
    | "not_configured"
    | "authentication_failed"
    | "model_unavailable"
    | "quota_exceeded"
    | "billing_required"
    | "temporarily_unavailable"
    | "unverified";
  statusLabel: string;
  lastSuccessfulAt: string | null;
  lastCheckedAt: string | null;
  latestErrorCategory: string | null;
  latestMessage: string | null;
  billingActionRequired: boolean;
}

function getStatusBadgeVariant(
  status: ProviderStatusView["status"]
): "success" | "accent" | "warning" | "error" | "neutral" {
  switch (status) {
    case "connected":
    case "available":
      return "success";
    case "quota_exceeded":
    case "billing_required":
    case "temporarily_unavailable":
      return "warning";
    case "authentication_failed":
    case "model_unavailable":
      return "error";
    case "disabled":
    case "not_configured":
    case "unverified":
    default:
      return "neutral";
  }
}

export default function ProfilePage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [studyHours, setStudyHours] = useState("2.5");
  const [stats, setStats] = useState({ subjectsCount: 0, quizzesCount: 0, materialsCount: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [aiStatuses, setAiStatuses] = useState<{
    gemini: ProviderStatusView | null;
    localNlp: ProviderStatusView | null;
    openai: ProviderStatusView | null;
  }>({ gemini: null, localNlp: null, openai: null });
  const [aiStatusLoading, setAiStatusLoading] = useState(true);
  const [testingProvider, setTestingProvider] = useState<"gemini" | "openai" | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/profile");
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) {
            setName(data.user.name);
            setEmail(data.user.email);
            setStudyHours(data.user.studyHours.toString());
            setStats(data.stats);
          }
        }
      } catch (err) {
        console.error("Fetch profile error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    async function loadAiStatus() {
      try {
        const res = await fetch("/api/ai/status?verify=1");
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) {
            setAiStatuses({
              gemini: data.gemini || null,
              localNlp: data.localNlp || null,
              openai: data.openai || null,
            });
          }
        }
      } catch (err) {
        console.error("Fetch AI provider status error:", err);
      } finally {
        if (!cancelled) setAiStatusLoading(false);
      }
    }

    load();
    loadAiStatus();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTestProvider = async (provider: "gemini" | "openai") => {
    setTestingProvider(provider);
    try {
      const res = await fetch("/api/ai/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiStatuses({
          gemini: data.gemini || null,
          localNlp: data.localNlp || null,
          openai: data.openai || null,
        });
      }
    } catch (err) {
      console.error("Test AI provider connection error:", err);
    } finally {
      setTestingProvider(null);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedSuccess(false);

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, studyHours: parseFloat(studyHours) }),
      });

      if (res.ok) {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 2500);
      }
    } catch (err) {
      console.error("Save profile error:", err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        <PageHeader
          title="Profile & Settings"
          description="Manage your account details, study schedule capacity, and display preferences."
        />

        {loading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
            <Skeleton className="h-72" />
          </div>
        ) : (
          <>
            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-4">
              <Card className="p-4 text-center">
                <span className="text-xs text-ink-muted">Subjects</span>
                <p className="text-2xl font-semibold text-ink mt-1">{stats.subjectsCount}</p>
              </Card>
              <Card className="p-4 text-center">
                <span className="text-xs text-ink-muted">Quizzes Taken</span>
                <p className="text-2xl font-semibold text-brand mt-1">{stats.quizzesCount}</p>
              </Card>
              <Card className="p-4 text-center">
                <span className="text-xs text-ink-muted">Study Materials</span>
                <p className="text-2xl font-semibold text-ink mt-1">{stats.materialsCount}</p>
              </Card>
            </div>

            {/* Appearance Settings */}
            <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-ink">Appearance</h2>
                <p className="text-xs text-ink-muted mt-0.5">
                  Choose Light mode, Dark mode, or follow your system preference.
                </p>
              </div>
              <ThemeToggle />
            </Card>

            {/* Account Settings Form */}
            <Card className="p-6 sm:p-7">
              <form onSubmit={handleSave} className="space-y-5">
                <h2 className="text-base font-semibold text-ink pb-3 border-b border-line">
                  Account Details
                </h2>

                {savedSuccess && (
                  <Alert variant="success">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="w-4 h-4 text-success" aria-hidden="true" />
                      Profile updated successfully.
                    </span>
                  </Alert>
                )}

                <div>
                  <label htmlFor="prof-name" className="block text-xs font-medium text-ink mb-1.5">
                    Full Name
                  </label>
                  <Input
                    id="prof-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor="prof-email" className="block text-xs font-medium text-ink mb-1.5">
                    Email Address
                  </label>
                  <Input
                    id="prof-email"
                    type="email"
                    disabled
                    value={email}
                    className="bg-surface-secondary text-ink-muted"
                  />
                </div>

                <div>
                  <label htmlFor="prof-hours" className="block text-xs font-medium text-ink mb-1.5">
                    Target Daily Study Hours
                  </label>
                  <Input
                    id="prof-hours"
                    type="number"
                    min="0.5"
                    max="12"
                    step="0.5"
                    value={studyHours}
                    onChange={(e) => setStudyHours(e.target.value)}
                  />
                  <p className="text-xs text-ink-muted mt-1">
                    Controls the total minutes scheduled by the adaptive study planner each day.
                  </p>
                </div>

                <div className="pt-4 border-t border-line flex justify-end">
                  <Button type="submit" disabled={saving}>
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{saving ? "Saving..." : "Save Changes"}</span>
                  </Button>
                </div>
              </form>
            </Card>

            {/* AI Provider Status */}
            <Card className="p-6 sm:p-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-line">
                <div>
                  <h2 className="text-base font-semibold text-ink flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-brand" aria-hidden="true" />
                    <span>AI Provider Status</span>
                  </h2>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Live connectivity and fallback health for document analysis and adaptive study tools.
                  </p>
                </div>
              </div>

              {aiStatusLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Skeleton className="h-44" />
                  <Skeleton className="h-44" />
                  <Skeleton className="h-44" />
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {(["gemini", "localNlp", "openai"] as const).map((slotKey) => {
                    const info = aiStatuses[slotKey];
                    const isLocal = slotKey === "localNlp";
                    const isOpenAI = slotKey === "openai";
                    const isDisabled = info?.status === "disabled";
                    const isTesting =
                      !isLocal && testingProvider === (slotKey === "gemini" ? "gemini" : "openai");

                    return (
                      <div
                        key={slotKey}
                        className="p-4 rounded-xl border border-line bg-surface-secondary/50 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-semibold text-ink">
                                {info?.displayName ||
                                  (slotKey === "gemini"
                                    ? "Google Gemini"
                                    : slotKey === "localNlp"
                                    ? "Local NLP"
                                    : "OpenAI")}
                              </h3>
                              <p className="text-[11px] text-ink-muted mt-0.5">
                                {slotKey === "gemini"
                                  ? info?.configured
                                    ? "Primary AI · Configured"
                                    : "Primary AI · Not configured"
                                  : isLocal
                                  ? "Secondary Fallback · Built-in"
                                  : isDisabled
                                  ? "Optional · Not required"
                                  : info?.configured
                                  ? "Optional · Configured"
                                  : "Optional · Not configured"}
                              </p>
                            </div>
                            <Badge variant={getStatusBadgeVariant(info?.status || "unverified")}>
                              {info?.statusLabel || "Not tested yet"}
                            </Badge>
                          </div>

                          <dl className="grid grid-cols-1 gap-1.5 text-xs pt-1 border-t border-line/70">
                            <div className="flex items-center justify-between gap-2">
                              <dt className="text-ink-muted">Engine</dt>
                              <dd className="font-mono text-[11px] text-ink text-right">
                                {info?.model || "—"}
                              </dd>
                            </div>
                            {!isLocal && !isDisabled && (
                              <>
                                <div className="flex items-center justify-between gap-2">
                                  <dt className="text-ink-muted">Last verified</dt>
                                  <dd className="text-ink">
                                    {info?.lastSuccessfulAt
                                      ? new Date(info.lastSuccessfulAt).toLocaleString()
                                      : "None recorded"}
                                  </dd>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                  <dt className="text-ink-muted">Latest error</dt>
                                  <dd className="font-mono text-[11px] text-ink">
                                    {info?.latestErrorCategory || "none"}
                                  </dd>
                                </div>
                              </>
                            )}
                          </dl>

                          {!isDisabled && info?.billingActionRequired ? (
                            <Alert variant="warning" title="Billing action required">
                              {info.latestMessage}
                            </Alert>
                          ) : info?.latestMessage && info.status !== "connected" ? (
                            <p className="text-[11px] text-ink-muted leading-relaxed">
                              {info.latestMessage}
                            </p>
                          ) : null}
                        </div>

                        <div className="pt-2 border-t border-line/70 flex justify-end">
                          {isLocal ? (
                            <span className="text-[11px] font-medium text-ink-muted py-1">
                              Always ready offline
                            </span>
                          ) : isOpenAI && isDisabled ? (
                            <span className="text-[11px] font-medium text-ink-muted py-1">
                              Disabled (no credits needed)
                            </span>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isTesting}
                              onClick={() =>
                                handleTestProvider(slotKey === "gemini" ? "gemini" : "openai")
                              }
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${isTesting ? "animate-spin" : ""}`}
                                aria-hidden="true"
                              />
                              <span>{isTesting ? "Testing..." : "Test Connection"}</span>
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Mastery Classification Thresholds */}
            <Card className="p-6 sm:p-7 space-y-4">
              <h2 className="text-base font-semibold text-ink flex items-center gap-2 pb-3 border-b border-line">
                <SlidersHorizontal className="w-4 h-4 text-brand" aria-hidden="true" />
                <span>Mastery Classification Thresholds</span>
              </h2>

              <p className="text-xs text-ink-muted leading-relaxed">
                Achievex categorizes each topic based on your recorded quiz accuracy:
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-danger-soft border border-danger/25 text-center">
                  <span className="text-[11px] font-semibold text-danger uppercase block">
                    Weak Topic
                  </span>
                  <span className="text-base font-semibold text-ink mt-1 block">0 – 49%</span>
                  <span className="text-[11px] text-ink-muted">High priority practice</span>
                </div>

                <div className="p-3.5 rounded-xl bg-warning-soft border border-warning/25 text-center">
                  <span className="text-[11px] font-semibold text-warning uppercase block">
                    Needs Work
                  </span>
                  <span className="text-base font-semibold text-ink mt-1 block">50 – 69%</span>
                  <span className="text-[11px] text-ink-muted">Targeted revision</span>
                </div>

                <div className="p-3.5 rounded-xl bg-brand-soft border border-brand/25 text-center">
                  <span className="text-[11px] font-semibold text-brand uppercase block">Good</span>
                  <span className="text-base font-semibold text-ink mt-1 block">70 – 84%</span>
                  <span className="text-[11px] text-ink-muted">Concept reinforcement</span>
                </div>

                <div className="p-3.5 rounded-xl bg-success-soft border border-success/25 text-center">
                  <span className="text-[11px] font-semibold text-success uppercase block">
                    Strong
                  </span>
                  <span className="text-base font-semibold text-ink mt-1 block">85 – 100%</span>
                  <span className="text-[11px] text-ink-muted">Light maintenance</span>
                </div>
              </div>
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
