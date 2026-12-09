"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Brain,
  Calendar,
  CheckCircle2,
  Clock,
  FileQuestion,
  Flame,
  History,
  RefreshCw,
  TrendingUp,
  Zap,
} from "lucide-react";
import { Badge, Card, PageHeader, ProgressBar, Skeleton } from "@/components/ui/primitives";

interface DashboardData {
  user: { name: string; email: string; studyHours: number };
  stats: {
    overallAccuracy: number;
    totalAttempted: number;
    totalCorrect: number;
    streakDays: number;
    preparationScore: number;
  };
  weakTopics: {
    topicId: string;
    topicName: string;
    subjectId: string;
    subjectName: string;
    accuracy: number;
    attempted: number;
    repeatedMistakesCount: number;
  }[];
  strongTopics: {
    topicId: string;
    topicName: string;
    subjectId: string;
    subjectName: string;
    accuracy: number;
    attempted: number;
  }[];
  needsImprovementTopics: {
    topicId: string;
    topicName: string;
    subjectId: string;
    subjectName: string;
    accuracy: number;
    attempted: number;
  }[];
  todayTasks: {
    id: string;
    title: string;
    duration: number;
    priority: string;
    taskType: string;
    status: string;
    topic?: { name: string };
  }[];
  upcomingExam: {
    subjectName: string;
    examDate: string;
    daysRemaining: number;
    targetScore: number;
  } | null;
  primaryAction: {
    title: string;
    subtitle: string;
    actionUrl: string;
    buttonText: string;
    badge: string;
  };
  recommendations: {
    subjectId: string;
    subjectName: string;
    topicId: string;
    topicName: string;
    actionTitle: string;
    actionType: string;
    reason: string;
    priority: string;
    accuracy: number;
  }[];
  historicalPriorities?: {
    topicId: string;
    topicName: string;
    subjectId: string;
    subjectName: string;
    historicalFrequency: string;
    frequencyRatio: string;
    studentAccuracy: number;
    examDaysAway: number | null;
    personalizedPriority: string;
    reason: string;
    recommendation: string;
    evidence: string;
  }[];
}

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [taskUpdating, setTaskUpdating] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/dashboard");
        if (res.status === 401) {
          router.push("/login");
          return;
        }
        const json = await res.json();
        if (!cancelled) setData(json);
      } catch (err) {
        console.error("Dashboard fetch error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const toggleTaskStatus = async (taskId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "completed" ? "pending" : "completed";
    setTaskUpdating(taskId);
    try {
      const res = await fetch("/api/study-plan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, status: nextStatus }),
      });
      if (res.ok) {
        setData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            todayTasks: prev.todayTasks.map((t) =>
              t.id === taskId ? { ...t, status: nextStatus } : t
            ),
          };
        });
      }
    } catch (err) {
      console.error("Update task status error:", err);
    } finally {
      setTaskUpdating(null);
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <Skeleton className="h-16" />
          <Skeleton className="h-28" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Skeleton className="h-72 lg:col-span-2" />
            <Skeleton className="h-72" />
          </div>
        </div>
      </DashboardLayout>
    );
  }

  const stats = data?.stats;
  const primaryAction = data?.primaryAction;
  const weakTopics = data?.weakTopics || [];
  const strongTopics = data?.strongTopics || [];
  const todayTasks = data?.todayTasks || [];
  const upcomingExam = data?.upcomingExam;
  const recommendations = data?.recommendations || [];
  const historicalPriorities = data?.historicalPriorities || [];
  const firstName = data?.user?.name ? data.user.name.split(" ")[0] : "";

  return (
    <DashboardLayout>
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Study Dashboard"}
        description="Track real quiz performance, high-priority topics, and today's adaptive tasks."
        actions={
          <Link
            href="/subjects?mode=upload"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-surface hover:bg-surface-secondary text-ink border border-line transition-colors focus-ring"
          >
            <span>Academic Structure & Syllabus</span>
          </Link>
        }
      />

      {/* Primary Recommended Action */}
      {primaryAction && (
        <Card className="p-5 sm:p-6 border-l-4 border-l-brand">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <Badge variant="accent">{primaryAction.badge}</Badge>
              <h2 className="text-lg sm:text-xl font-semibold text-ink tracking-tight">
                {primaryAction.title}
              </h2>
              <p className="text-sm text-ink-muted max-w-2xl leading-relaxed">
                {primaryAction.subtitle}
              </p>
            </div>

            <Link
              href={primaryAction.actionUrl}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium achievex-gradient achievex-gradient-hover text-white transition-all flex-shrink-0 focus-ring"
            >
              <span>{primaryAction.buttonText}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </Card>
      )}

      {/* Key Performance Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">Preparation Index</span>
            <TrendingUp className="w-4 h-4 text-brand" aria-hidden="true" />
          </div>
          <div>
            <span className="text-2xl sm:text-3xl font-semibold text-ink">
              {stats?.preparationScore ?? 0}%
            </span>
            <p className="text-xs text-ink-muted mt-0.5">
              {stats?.totalAttempted ? "From quiz performance" : "No quiz attempts yet"}
            </p>
          </div>
          <ProgressBar value={stats?.preparationScore ?? 0} tone="brand" label="Preparation Index" />
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">Questions Attempted</span>
            <FileQuestion className="w-4 h-4 text-brand" aria-hidden="true" />
          </div>
          <div>
            <span className="text-2xl sm:text-3xl font-semibold text-ink">
              {stats?.totalAttempted ?? 0}
            </span>
            <p className="text-xs text-ink-muted mt-0.5">
              {stats?.totalCorrect ?? 0} answered correctly
            </p>
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">Overall Accuracy</span>
            <Award className="w-4 h-4 text-success" aria-hidden="true" />
          </div>
          <div>
            <span className="text-2xl sm:text-3xl font-semibold text-ink">
              {stats?.overallAccuracy ?? 0}%
            </span>
            <p className="text-xs text-ink-muted mt-0.5">Across completed quizzes</p>
          </div>
          <ProgressBar value={stats?.overallAccuracy ?? 0} tone="success" label="Overall Accuracy" />
        </Card>

        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-ink-muted">Study Streak</span>
            <Flame className="w-4 h-4 text-warning" aria-hidden="true" />
          </div>
          <div>
            <span className="text-2xl sm:text-3xl font-semibold text-ink">
              {stats?.streakDays ?? 0} Days
            </span>
            <p className="text-xs text-ink-muted mt-0.5">
              {(stats?.streakDays ?? 0) > 0 ? "Active daily streak" : "No streak yet"}
            </p>
          </div>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Historical Exam Priorities */}
          {historicalPriorities.length > 0 && (
            <Card className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-line">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-brand" aria-hidden="true" />
                  <h3 className="text-base font-semibold text-ink">Topics Worth Prioritizing</h3>
                </div>
                <Link
                  href="/past-papers/trends"
                  className="text-xs font-medium text-brand hover:underline"
                >
                  View all trends &rarr;
                </Link>
              </div>

              <div className="divide-y divide-line mt-2">
                {historicalPriorities.map((item) => (
                  <div
                    key={item.topicId}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-ink">
                          {item.subjectName} — {item.topicName}
                        </span>
                        <Badge
                          variant={
                            item.personalizedPriority === "High"
                              ? "error"
                              : item.personalizedPriority === "Medium"
                              ? "warning"
                              : "success"
                          }
                        >
                          {item.personalizedPriority} Priority
                        </Badge>
                      </div>
                      <p className="text-xs text-ink-muted leading-relaxed">{item.evidence}</p>
                      <div className="flex items-center gap-3 text-xs text-ink-muted flex-wrap">
                        <span>
                          Accuracy: <strong className="text-ink">{item.studentAccuracy}%</strong>
                        </span>
                        <span>•</span>
                        <span>Historical frequency: {item.historicalFrequency}</span>
                        {item.examDaysAway !== null && (
                          <>
                            <span>•</span>
                            <span>{item.examDaysAway} days to exam</span>
                          </>
                        )}
                      </div>
                    </div>

                    <Link
                      href={`/past-papers/practice?topicId=${item.topicId}&subjectId=${item.subjectId}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-secondary hover:bg-line text-ink border border-line transition-colors flex-shrink-0 self-start sm:self-center"
                    >
                      <Zap className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                      <span>Practice Patterns</span>
                    </Link>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Weak Topics */}
          <Card className="p-6">
            <div className="flex items-center justify-between pb-4 border-b border-line">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-danger" aria-hidden="true" />
                <h3 className="text-base font-semibold text-ink">Weak Topics Needing Attention</h3>
              </div>
              <Badge variant="error">Accuracy &lt; 50%</Badge>
            </div>

            {weakTopics.length === 0 ? (
              <div className="py-8 text-center text-sm text-ink-muted">
                <CheckCircle2 className="w-7 h-7 text-success mx-auto mb-2" aria-hidden="true" />
                No critical weak topics identified yet. Complete quizzes to detect areas for improvement.
              </div>
            ) : (
              <div className="divide-y divide-line mt-2">
                {weakTopics.map((topic) => (
                  <div
                    key={topic.topicId}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-ink">{topic.topicName}</span>
                        <span className="text-xs text-ink-muted">• {topic.subjectName}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-ink-muted mt-1 flex-wrap">
                        <span>
                          Accuracy: <strong className="text-danger">{topic.accuracy}%</strong>
                        </span>
                        <span>•</span>
                        <span>{topic.attempted} attempted</span>
                        {topic.repeatedMistakesCount > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-warning font-medium">
                              {topic.repeatedMistakesCount} repeated mistakes
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <Link
                      href={`/quiz/generate?topicId=${topic.topicId}&subjectId=${topic.subjectId}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-danger-soft text-danger border border-danger/25 hover:opacity-90 transition-opacity self-start sm:self-center"
                    >
                      <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Practice Now</span>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Strong Topics */}
          <Card className="p-6">
            <div className="flex items-center justify-between pb-4 border-b border-line">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-success" aria-hidden="true" />
                <h3 className="text-base font-semibold text-ink">Strong Topics</h3>
              </div>
              <Badge variant="success">Accuracy &ge; 85%</Badge>
            </div>

            {strongTopics.length === 0 ? (
              <p className="py-8 text-center text-sm text-ink-muted">
                Complete quizzes to confirm mastery in your strongest topics.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                {strongTopics.map((topic) => (
                  <div
                    key={topic.topicId}
                    className="p-3.5 rounded-xl bg-surface-secondary border border-line flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink truncate">{topic.topicName}</p>
                      <p className="text-xs text-ink-muted truncate">{topic.subjectName}</p>
                    </div>
                    <span className="text-base font-semibold text-success flex-shrink-0">
                      {topic.accuracy}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Personalized Recommendations */}
          {recommendations.length > 0 && (
            <Card className="p-6">
              <div className="flex items-center gap-2 pb-4 border-b border-line">
                <Brain className="w-4 h-4 text-brand" aria-hidden="true" />
                <h3 className="text-base font-semibold text-ink">Study Recommendations</h3>
              </div>

              <div className="space-y-3 mt-4">
                {recommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-surface-secondary border border-line space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-brand">{rec.actionTitle}</span>
                      <Badge
                        variant={
                          rec.priority === "high"
                            ? "error"
                            : rec.priority === "medium"
                            ? "warning"
                            : "neutral"
                        }
                      >
                        {rec.priority} priority
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-muted leading-relaxed">{rec.reason}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Right Column: Exam Countdown & Today's Tasks */}
        <div className="space-y-6">
          {upcomingExam ? (
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-brand uppercase tracking-wider">
                  Upcoming Exam
                </span>
                <Calendar className="w-4 h-4 text-ink-muted" aria-hidden="true" />
              </div>

              <div>
                <h4 className="text-lg font-semibold text-ink">{upcomingExam.subjectName}</h4>
                <p className="text-xs text-ink-muted mt-0.5">
                  {new Date(upcomingExam.examDate).toLocaleDateString("en-US", {
                    month: "long",
                    day: "numeric",
                    year: "numeric",
                  })}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-surface-secondary border border-line grid grid-cols-2 divide-x divide-line text-center">
                <div>
                  <span className="text-2xl font-semibold text-brand">
                    {upcomingExam.daysRemaining}
                  </span>
                  <span className="block text-[11px] font-medium text-ink-muted mt-0.5">
                    Days Left
                  </span>
                </div>
                <div>
                  <span className="text-2xl font-semibold text-success">
                    {upcomingExam.targetScore}%
                  </span>
                  <span className="block text-[11px] font-medium text-ink-muted mt-0.5">
                    Target Score
                  </span>
                </div>
              </div>

              <Link
                href="/study-plan"
                className="w-full py-2 rounded-xl text-xs font-medium bg-surface-secondary hover:bg-line text-ink border border-line flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>View Study Schedule</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </Card>
          ) : (
            <Card className="p-6 text-center space-y-3">
              <Calendar className="w-7 h-7 text-ink-muted mx-auto" aria-hidden="true" />
              <div>
                <h4 className="text-sm font-semibold text-ink">No Exam Date Set</h4>
                <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                  Add an exam date to any subject to track countdowns and pace daily tasks.
                </p>
              </div>
              <Link
                href="/subjects"
                className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-medium bg-brand hover:bg-brand-hover text-white transition-colors"
              >
                Open Academic Structure
              </Link>
            </Card>
          )}

          {/* Today's Tasks */}
          <Card className="p-6">
            <div className="flex items-center justify-between pb-4 border-b border-line">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-brand" aria-hidden="true" />
                <h3 className="text-base font-semibold text-ink">Today&apos;s Study Tasks</h3>
              </div>
              <Link href="/study-plan" className="text-xs font-medium text-brand hover:underline">
                View all
              </Link>
            </div>

            {todayTasks.length === 0 ? (
              <div className="py-8 text-center text-xs text-ink-muted space-y-2">
                <p>No study plan available yet.</p>
                <Link href="/study-plan" className="text-brand font-medium hover:underline inline-block">
                  Generate adaptive study plan
                </Link>
              </div>
            ) : (
              <div className="space-y-2.5 mt-4">
                {todayTasks.map((task) => {
                  const isDone = task.status === "completed";
                  const isUpdating = taskUpdating === task.id;

                  return (
                    <div
                      key={task.id}
                      onClick={() => !isUpdating && toggleTaskStatus(task.id, task.status)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if ((e.key === "Enter" || e.key === " ") && !isUpdating) {
                          e.preventDefault();
                          toggleTaskStatus(task.id, task.status);
                        }
                      }}
                      className={`p-3.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-3 focus-ring ${
                        isDone
                          ? "bg-surface-secondary/60 border-line opacity-65"
                          : "bg-surface-secondary border-line hover:border-line-strong"
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 border transition-colors ${
                          isDone
                            ? "bg-success border-success text-white"
                            : "border-line-strong bg-surface text-transparent"
                        }`}
                      >
                        {isUpdating ? (
                          <RefreshCw className="w-3 h-3 animate-spin text-ink-muted" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs font-medium leading-snug ${
                            isDone ? "line-through text-ink-muted" : "text-ink"
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="flex items-center gap-2 text-[11px] text-ink-muted mt-1">
                          <span>{task.duration}m</span>
                          <span>•</span>
                          <span className="capitalize">{task.taskType.replace("_", " ")}</span>
                          <span>•</span>
                          <span
                            className={`font-medium capitalize ${
                              task.priority === "high" ? "text-danger" : "text-ink-muted"
                            }`}
                          >
                            {task.priority}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
