"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import { BarChart3, BookOpen, TrendingUp } from "lucide-react";
import { Badge, Card, PageHeader, ProgressBar, Skeleton } from "@/components/ui/primitives";

interface TopicStat {
  name: string;
  subject: string;
  accuracy: number;
  attempted: number;
  status: "weak" | "needs_improvement" | "good" | "strong";
}

interface SubjectStat {
  subjectId: string;
  subjectName: string;
  totalQuizzes: number;
  questionsAttempted: number;

  accuracy: number;
}

interface QuizHistoryItem {
  attemptId: string;
  quizId: string;
  title: string;
  subjectName: string;
  score: number;
  totalQuestions: number;
  accuracy: number;
  date?: string;
}

interface AccuracyPoint {
  index: number;
  date: string;
  quizAccuracy: number;
  runningAccuracy: number;
  quizTitle: string;
}

interface AnalyticsData {
  overallAccuracy: number;
  totalAttempted: number;
  totalCorrect: number;
  streakDays: number;
  accuracyOverTime: AccuracyPoint[];
  topicPerformance: TopicStat[];
  subjectPerformance: SubjectStat[];
  quizHistory: QuizHistoryItem[];
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/analytics");
        if (res.ok) {
          const json = await res.json();
          if (!cancelled) setData(json);
        }
      } catch (err) {
        console.error("Fetch analytics error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <Skeleton className="h-16" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-64" />
          <Skeleton className="h-72" />
        </div>
      </DashboardLayout>
    );
  }

  const accuracyPoints = data?.accuracyOverTime || [];
  const topicStats = data?.topicPerformance || [];
  const subjectStats = data?.subjectPerformance || [];
  const history = data?.quizHistory || [];

  return (
    <DashboardLayout>
      <PageHeader
        title="Performance Analytics"
        description="Chronological quiz trajectories, topic mastery distribution, and subject comparisons."
        badge={<Badge variant="accent">Real-Time</Badge>}
      />

      {/* Metric Highlights */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <span className="text-xs font-medium text-ink-muted">Cumulative Accuracy</span>
          <p className="text-2xl sm:text-3xl font-semibold text-ink mt-2">
            {data?.overallAccuracy ?? 0}%
          </p>
          <span className="text-xs text-ink-muted mt-1 block">Across all assessments</span>
        </Card>

        <Card className="p-5">
          <span className="text-xs font-medium text-ink-muted">Total Solved</span>
          <p className="text-2xl sm:text-3xl font-semibold text-ink mt-2">
            {data?.totalAttempted ?? 0}
          </p>
          <span className="text-xs text-ink-muted mt-1 block">
            {data?.totalCorrect ?? 0} correct answers
          </span>
        </Card>

        <Card className="p-5">
          <span className="text-xs font-medium text-ink-muted">Weak Topics</span>
          <p className="text-2xl sm:text-3xl font-semibold text-danger mt-2">
            {topicStats.filter((t) => t.status === "weak").length}
          </p>
          <span className="text-xs text-ink-muted mt-1 block">&lt; 50% accuracy</span>
        </Card>

        <Card className="p-5">
          <span className="text-xs font-medium text-ink-muted">Mastered Topics</span>
          <p className="text-2xl sm:text-3xl font-semibold text-success mt-2">
            {topicStats.filter((t) => t.status === "strong").length}
          </p>
          <span className="text-xs text-ink-muted mt-1 block">&ge; 85% accuracy</span>
        </Card>
      </div>

      {/* Accuracy Over Time Chart */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-line">
          <div>
            <h2 className="text-base font-semibold text-ink flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-brand" aria-hidden="true" />
              <span>Accuracy Over Time</span>
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">Chronological quiz score trajectory</p>
          </div>
          <Badge variant="neutral">{accuracyPoints.length} Assessments</Badge>
        </div>

        {accuracyPoints.length < 2 ? (
          <div className="py-12 text-center text-ink-muted text-sm">
            Complete at least two quizzes to view your chronological learning curve.
          </div>
        ) : (
          <div className="pt-2">
            <div className="w-full h-56 relative">
              <svg
                className="w-full h-full overflow-visible"
                viewBox="0 0 600 200"
                preserveAspectRatio="none"
                role="img"
                aria-label="Quiz accuracy over time line chart"
              >
                <line x1="0" y1="20" x2="600" y2="20" stroke="var(--border-default)" strokeDasharray="4" />
                <line x1="0" y1="65" x2="600" y2="65" stroke="var(--border-default)" strokeDasharray="4" />
                <line x1="0" y1="110" x2="600" y2="110" stroke="var(--border-default)" strokeDasharray="4" />
                <line x1="0" y1="155" x2="600" y2="155" stroke="var(--border-default)" strokeDasharray="4" />

                <defs>
                  <linearGradient id="achievexAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                <path
                  d={`M 0 180 ${accuracyPoints
                    .map((p, idx) => {
                      const x = (idx / (accuracyPoints.length - 1)) * 600;
                      const y = 180 - (p.quizAccuracy / 100) * 160;
                      return `L ${x} ${y}`;
                    })
                    .join(" ")} L 600 180 Z`}
                  fill="url(#achievexAreaGrad)"
                />

                <polyline
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={accuracyPoints
                    .map((p, idx) => {
                      const x = (idx / (accuracyPoints.length - 1)) * 600;
                      const y = 180 - (p.quizAccuracy / 100) * 160;
                      return `${x},${y}`;
                    })
                    .join(" ")}
                />

                {accuracyPoints.map((p, idx) => {
                  const x = (idx / (accuracyPoints.length - 1)) * 600;
                  const y = 180 - (p.quizAccuracy / 100) * 160;
                  return (
                    <circle
                      key={idx}
                      cx={x}
                      cy={y}
                      r="4.5"
                      fill="var(--accent-primary)"
                      stroke="var(--bg-surface)"
                      strokeWidth="2"
                    >
                      <title>{`${p.quizTitle}: ${p.quizAccuracy}%`}</title>
                    </circle>
                  );
                })}
              </svg>

              <div className="flex justify-between text-[11px] text-ink-muted mt-2">
                {accuracyPoints.map((p, idx) => (
                  <span key={idx}>{p.date}</span>
                ))}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Topic Breakdown & Subject Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <h2 className="text-base font-semibold text-ink flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-brand" aria-hidden="true" />
              <span>Topic-Level Accuracy</span>
            </h2>
            <span className="text-xs text-ink-muted">Lowest accuracy first</span>
          </div>

          <div className="space-y-4 pt-1">
            {topicStats.length === 0 ? (
              <div className="py-10 text-center text-ink-muted text-sm">
                Your learning analytics will appear here once you complete practice sessions.
              </div>
            ) : (
              topicStats.map((topic) => {
                const tone =
                  topic.status === "weak"
                    ? "error"
                    : topic.status === "needs_improvement"
                      ? "warning"
                      : topic.status === "good"
                        ? "brand"
                        : "success";

                return (
                  <div key={`${topic.subject}-${topic.name}`} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-ink truncate">
                        {topic.name}{" "}
                        <span className="text-ink-muted font-normal">({topic.subject})</span>
                      </span>
                      <Badge
                        variant={
                          topic.status === "weak"
                            ? "error"
                            : topic.status === "needs_improvement"
                              ? "warning"
                              : topic.status === "good"
                                ? "accent"
                                : "success"
                        }
                      >
                        {topic.accuracy}% • {topic.status.replace("_", " ")}
                      </Badge>
                    </div>
                    <ProgressBar value={Math.max(4, topic.accuracy)} tone={tone} label={topic.name} />
                  </div>
                );
              })
            )}
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-base font-semibold text-ink pb-3 border-b border-line flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-brand" aria-hidden="true" />
            <span>Subject Summary</span>
          </h2>

          <div className="space-y-3">
            {subjectStats.length === 0 ? (
              <div className="py-10 text-center text-ink-muted text-sm">
                No subjects registered yet. Upload your syllabus to get started.
              </div>
            ) : (
              subjectStats.map((sub) => (
                <div
                  key={sub.subjectId}
                  className="p-3.5 rounded-xl bg-surface-secondary border border-line"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink truncate">{sub.subjectName}</h3>
                    <span className="text-sm font-semibold text-brand">{sub.accuracy}%</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-ink-muted mt-1.5">
                    <span>{sub.totalQuizzes} quizzes</span>
                    <span>•</span>
                    <span>{sub.questionsAttempted} questions</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Assessment History Log */}
      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-ink pb-3 border-b border-line">
          Assessment History
        </h2>

        {history.length === 0 ? (
          <p className="text-sm text-ink-muted py-8 text-center">No quiz attempts yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-secondary text-ink-muted uppercase text-[11px] tracking-wider border-b border-line">
                <tr>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Subject</th>
                  <th className="py-3 px-4 font-semibold">Quiz Title</th>
                  <th className="py-3 px-4 font-semibold">Score</th>
                  <th className="py-3 px-4 font-semibold">Accuracy</th>
                  <th className="py-3 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {history.map((item) => (
                  <tr key={item.attemptId} className="hover:bg-surface-secondary/50 transition-colors">
                    <td className="py-3 px-4 text-ink-muted whitespace-nowrap">
                      {item.date
                        ? new Date(item.date).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                        : "Recent"}
                    </td>
                    <td className="py-3 px-4 font-medium text-ink">{item.subjectName}</td>
                    <td className="py-3 px-4 text-ink-muted">{item.title}</td>
                    <td className="py-3 px-4 font-semibold text-ink whitespace-nowrap">
                      {item.score} / {item.totalQuestions}
                    </td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={
                          item.accuracy >= 85
                            ? "success"
                            : item.accuracy >= 70
                              ? "accent"
                              : "error"
                        }
                      >
                        {item.accuracy}%
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/quiz/${item.quizId}`}
                        className="text-xs font-medium text-brand hover:underline"
                      >
                        Retake &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </DashboardLayout>
  );
}
