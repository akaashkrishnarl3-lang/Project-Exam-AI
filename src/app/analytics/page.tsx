"use client";

import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  BarChart3,
  TrendingUp,
  Award,
  Calendar,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileQuestion,
} from "lucide-react";
import Link from "next/link";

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

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await fetch("/api/analytics");
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.error("Fetch analytics error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading) {
    return (
      <DashboardLayout>
        <div className="space-y-6 animate-pulse">
          <div className="h-28 rounded-2xl bg-slate-800/40" />
          <div className="h-64 rounded-2xl bg-slate-800/40" />
          <div className="h-80 rounded-2xl bg-slate-800/40" />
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
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
          <span>Performance Analytics</span>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
            Real-Time
          </span>
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          Visualizations of learning curves, topic accuracy distribution, and historical exam readiness.
        </p>
      </div>

      {/* METRIC HIGHLIGHTS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card p-5 rounded-2xl">
          <span className="text-xs font-medium text-slate-400">Cumulative Accuracy</span>
          <p className="text-3xl font-extrabold text-white mt-2">{data?.overallAccuracy ?? 0}%</p>
          <span className="text-xs text-indigo-400 font-semibold mt-1 block">Across all assessments</span>
        </div>

        <div className="glass-card p-5 rounded-2xl">
          <span className="text-xs font-medium text-slate-400">Total Solved</span>
          <p className="text-3xl font-extrabold text-white mt-2">{data?.totalAttempted ?? 0}</p>
          <span className="text-xs text-slate-500 mt-1 block">{data?.totalCorrect ?? 0} correct answers</span>
        </div>

        <div className="glass-card p-5 rounded-2xl">
          <span className="text-xs font-medium text-slate-400">Weak Topics</span>
          <p className="text-3xl font-extrabold text-red-400 mt-2">
            {topicStats.filter((t) => t.status === "weak").length}
          </p>
          <span className="text-xs text-red-400/80 font-semibold mt-1 block">&lt; 50% accuracy</span>
        </div>

        <div className="glass-card p-5 rounded-2xl">
          <span className="text-xs font-medium text-slate-400">Mastered Topics</span>
          <p className="text-3xl font-extrabold text-emerald-400 mt-2">
            {topicStats.filter((t) => t.status === "strong").length}
          </p>
          <span className="text-xs text-emerald-400/80 font-semibold mt-1 block">&ge; 85% accuracy</span>
        </div>
      </div>

      {/* ACCURACY OVER TIME LINE CHART (Section 17) */}
      <div className="glass-card p-6 md:p-8 rounded-2xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              <span>Overall Accuracy Over Time</span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">Chronological trajectory of quiz scores</p>
          </div>
          <span className="text-xs font-semibold text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-full border border-indigo-500/20">
            {accuracyPoints.length} Assessments
          </span>
        </div>

        {accuracyPoints.length < 2 ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            Complete at least two quizzes to generate your chronological learning curve.
          </div>
        ) : (
          <div className="pt-4">
            {/* Custom SVG Line Chart */}
            <div className="w-full h-56 relative">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 600 200" preserveAspectRatio="none">
                {/* Horizontal grid lines */}
                <line x1="0" y1="20" x2="600" y2="20" stroke="#1e293b" strokeDasharray="4" />
                <line x1="0" y1="65" x2="600" y2="65" stroke="#1e293b" strokeDasharray="4" />
                <line x1="0" y1="110" x2="600" y2="110" stroke="#1e293b" strokeDasharray="4" />
                <line x1="0" y1="155" x2="600" y2="155" stroke="#1e293b" strokeDasharray="4" />

                {/* SVG Area gradient */}
                <defs>
                  <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6366f1" stopOpacity="0.3" />
                    <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Area Fill */}
                <path
                  d={`
                    M 0 180
                    ${accuracyPoints
                      .map((p, idx) => {
                        const x = (idx / (accuracyPoints.length - 1)) * 600;
                        const y = 180 - (p.quizAccuracy / 100) * 160;
                        return `L ${x} ${y}`;
                      })
                      .join(" ")}
                    L 600 180 Z
                  `}
                  fill="url(#areaGrad)"
                />

                {/* Main Line */}
                <polyline
                  fill="none"
                  stroke="#818cf8"
                  strokeWidth="3"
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

                {/* Data Points */}
                {accuracyPoints.map((p, idx) => {
                  const x = (idx / (accuracyPoints.length - 1)) * 600;
                  const y = 180 - (p.quizAccuracy / 100) * 160;
                  return (
                    <circle
                      key={idx}
                      cx={x}
                      cy={y}
                      r="5"
                      fill="#6366f1"
                      stroke="#ffffff"
                      strokeWidth="2"
                    />
                  );
                })}
              </svg>

              {/* X Axis Labels */}
              <div className="flex justify-between text-[10px] text-slate-500 mt-2">
                {accuracyPoints.map((p, idx) => (
                  <span key={idx}>{p.date}</span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* TOPIC PERFORMANCE BAR CHART & SUBJECT BREAKDOWN (Section 17) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Topic Performance Bar Chart (2 cols) */}
        <div className="lg:col-span-2 glass-card p-6 rounded-2xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-purple-400" />
              <span>Topic-Level Accuracy Breakdown</span>
            </h3>
            <span className="text-xs text-slate-400 font-medium">Ranked by Mastery</span>
          </div>

          <div className="space-y-4 pt-2">
            {topicStats.map((topic) => (
              <div key={topic.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200">
                    {topic.name} <span className="text-slate-500 font-normal">({topic.subject})</span>
                  </span>
                  <span
                    className={`font-black uppercase text-[11px] ${
                      topic.status === "weak"
                        ? "text-red-400"
                        : topic.status === "needs_improvement"
                        ? "text-amber-400"
                        : topic.status === "good"
                        ? "text-indigo-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {topic.accuracy}% ({topic.status.replace("_", " ")})
                  </span>
                </div>

                {/* Colored Bar */}
                <div className="w-full bg-slate-900 rounded-full h-3 overflow-hidden border border-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      topic.status === "weak"
                        ? "bg-red-500"
                        : topic.status === "needs_improvement"
                        ? "bg-amber-500"
                        : topic.status === "good"
                        ? "bg-indigo-500"
                        : "bg-emerald-500"
                    }`}
                    style={{ width: `${Math.max(5, topic.accuracy)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Subject Comparison (1 col) */}
        <div className="glass-card p-6 rounded-2xl space-y-4">
          <h3 className="text-base font-bold text-white pb-3 border-b border-slate-800 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-400" />
            <span>Subject Comparisons</span>
          </h3>

          <div className="space-y-3">
            {subjectStats.map((sub) => (
              <div key={sub.subjectId} className="p-4 rounded-xl bg-slate-900/60 border border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white">{sub.subjectName}</h4>
                  <span className="text-sm font-black text-indigo-400">{sub.accuracy}%</span>
                </div>
                <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-2">
                  <span>{sub.totalQuizzes} quizzes</span>
                  <span>•</span>
                  <span>{sub.questionsAttempted} questions</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* HISTORICAL QUIZ ATTEMPTS TABLE (Section 17) */}
      <div className="glass-card p-6 md:p-8 rounded-2xl space-y-4">
        <h3 className="text-base font-bold text-white pb-3 border-b border-slate-800">
          Assessment History Log
        </h3>

        {history.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No assessments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-900/80 text-slate-400 uppercase text-[10px] tracking-wider border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Quiz Title</th>
                  <th className="py-3 px-4">Score</th>
                  <th className="py-3 px-4">Accuracy</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {history.map((item) => (
                  <tr key={item.attemptId} className="hover:bg-slate-850/50 transition-colors">
                    <td className="py-3 px-4 text-slate-400">
                      {item.date ? new Date(item.date).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "Recent"}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-200">{item.subjectName}</td>
                    <td className="py-3 px-4 font-medium text-slate-300">{item.title}</td>
                    <td className="py-3 px-4 font-bold text-white">
                      {item.score} / {item.totalQuestions}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                          item.accuracy >= 85
                            ? "bg-emerald-500/20 text-emerald-300"
                            : item.accuracy >= 70
                            ? "bg-indigo-500/20 text-indigo-300"
                            : "bg-red-500/20 text-red-300"
                        }`}
                      >
                        {item.accuracy}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/quiz/${item.quizId}`}
                        className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold hover:underline"
                      >
                        Review &rarr;
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
