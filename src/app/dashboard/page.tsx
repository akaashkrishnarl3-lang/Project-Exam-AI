"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Sparkles,
  ArrowRight,
  Target,
  Flame,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  Award,
  Zap,
  Clock,
  TrendingUp,
  Brain,
  FileQuestion,
  RefreshCw,
  History,
} from "lucide-react";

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

  const fetchDashboardData = useCallback(async () => {
    try {
      const res = await fetch("/api/dashboard");
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error("Dashboard fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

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
        <div className="space-y-6 animate-pulse">
          <div className="h-28 rounded-2xl bg-slate-800/40" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-slate-800/40" />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="h-80 rounded-2xl bg-slate-800/40 lg:col-span-2" />
            <div className="h-80 rounded-2xl bg-slate-800/40" />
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

  return (
    <DashboardLayout>
      {/* 1. PRIMARY ACTION BANNER (Section 22: Never leave user wondering what to do next) */}
      {primaryAction && (
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-900/60 via-purple-900/40 to-slate-900 border border-indigo-500/30 p-6 shadow-xl">
          <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold border border-indigo-500/40">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                <span>PRIMARY RECOMMENDED ACTION</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                {primaryAction.title}
              </h2>
              <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
                {primaryAction.subtitle}
              </p>
            </div>

            <Link
              href={primaryAction.actionUrl}
              className="px-6 py-3.5 rounded-xl font-bold text-sm bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 flex-shrink-0 transition-all group"
            >
              <span>{primaryAction.buttonText}</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </Link>
          </div>
        </div>
      )}

      {/* 2. OVERALL PROGRESS METRICS CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Overall Preparation Readiness */}
        <div className="glass-card p-5 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Preparation Index</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white">
              {stats?.preparationScore ?? 68}%
            </span>
            <span className="text-xs text-emerald-400 font-semibold">+4% this week</span>
          </div>
          <div className="mt-3 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-indigo-500 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${stats?.preparationScore ?? 68}%` }}
            />
          </div>
        </div>

        {/* Metric 2: Questions Attempted */}
        <div className="glass-card p-5 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Questions Attempted</span>
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 text-purple-400 flex items-center justify-center">
              <FileQuestion className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white">
              {stats?.totalAttempted ?? 0}
            </span>
            <span className="text-xs text-slate-400">total questions</span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            {stats?.totalCorrect ?? 0} answered correctly
          </p>
        </div>

        {/* Metric 3: Overall Accuracy */}
        <div className="glass-card p-5 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Overall Accuracy</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white">
              {stats?.overallAccuracy ?? 0}%
            </span>
            <span className="text-xs text-slate-400 font-medium">overall rate</span>
          </div>
          <div className="mt-3 w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${stats?.overallAccuracy ?? 0}%` }}
            />
          </div>
        </div>

        {/* Metric 4: Current Study Streak */}
        <div className="glass-card p-5 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Study Streak</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-white">
              {stats?.streakDays ?? 0} Days
            </span>
            <span className="text-xs text-amber-400 font-semibold">Active Streak!</span>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Consistent practice boosts long-term recall
          </p>
        </div>
      </div>

      {/* 3. MAIN DASHBOARD CONTENT GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Historical Exam Priority, Weak Topics & Strong Topics (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* HISTORICAL EXAM PRIORITY (Section 5: Topics Worth Prioritizing) */}
          {historicalPriorities.length > 0 && (
            <div className="glass-card p-6 rounded-2xl border-sky-500/30 bg-gradient-to-br from-slate-900 via-[#0b101d] to-sky-950/20">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-sky-400" />
                  <h3 className="font-bold text-white text-base">Topics Worth Prioritizing</h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-sky-400 bg-sky-500/10 px-2.5 py-1 rounded-full font-semibold border border-sky-500/20">
                    Past-Exam Trend Intelligence
                  </span>
                  <Link
                    href="/past-papers/trends"
                    className="text-xs text-slate-400 hover:text-sky-300 font-medium transition-colors"
                  >
                    View All Trends &rarr;
                  </Link>
                </div>
              </div>

              <div className="divide-y divide-slate-800/60 mt-3">
                {historicalPriorities.map((item) => (
                  <div
                    key={item.topicId}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-white group-hover:text-sky-300 transition-colors">
                          {item.subjectName} — {item.topicName}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                            item.personalizedPriority === "High"
                              ? "bg-red-500/10 text-red-300 border-red-500/30"
                              : item.personalizedPriority === "Medium"
                              ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                              : "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                          }`}
                        >
                          {item.personalizedPriority} Priority
                        </span>
                      </div>

                      {/* Evidence block */}
                      <p className="text-xs text-slate-300 leading-relaxed font-medium">
                        {item.evidence}
                      </p>

                      <div className="flex items-center gap-3 text-xs text-slate-400 flex-wrap">
                        <span>
                          Your current accuracy:{" "}
                          <strong
                            className={
                              item.studentAccuracy < 50
                                ? "text-red-400"
                                : item.studentAccuracy < 70
                                ? "text-amber-400"
                                : "text-emerald-400"
                            }
                          >
                            {item.studentAccuracy}%
                          </strong>
                        </span>
                        <span>•</span>
                        <span>Historical: <strong className="text-sky-400">{item.historicalFrequency}</strong></span>
                        {item.examDaysAway !== null && (
                          <>
                            <span>•</span>
                            <span>Exam: <strong className="text-indigo-300">{item.examDaysAway} days away</strong></span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end gap-2 flex-shrink-0">
                      <Link
                        href={`/past-papers/practice?topicId=${item.topicId}&subjectId=${item.subjectId}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30 transition-all cursor-pointer"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>Practice Patterns</span>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400">
                <span>Evidence-based analysis from uploaded past question papers.</span>
                <span className="text-slate-400 italic">Not a guarantee of future questions</span>
              </div>
            </div>
          )}

          {/* WEAK TOPICS SECTION (Lowest performing topics) */}
          <div className="glass-card p-6 rounded-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                <h3 className="font-bold text-white text-base">Weak Topics Needing Attention</h3>
              </div>
              <span className="text-xs text-red-400 bg-red-500/10 px-2.5 py-1 rounded-full font-semibold border border-red-500/20">
                Accuracy &lt; 50%
              </span>
            </div>

            {weakTopics.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-sm">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-80" />
                No critical weak topics identified yet. Complete quizzes to detect weak areas!
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60 mt-2">
                {weakTopics.map((topic) => (
                  <div
                    key={topic.topicId}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-100 group-hover:text-indigo-300 transition-colors">
                          {topic.topicName}
                        </span>
                        <span className="text-[11px] text-slate-400 font-medium">
                          • {topic.subjectName}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
                        <span>Accuracy: <strong className="text-red-400">{topic.accuracy}%</strong></span>
                        <span>•</span>
                        <span>{topic.attempted} questions attempted</span>
                        {topic.repeatedMistakesCount > 0 && (
                          <>
                            <span>•</span>
                            <span className="text-amber-400 font-semibold">
                              {topic.repeatedMistakesCount} repeated mistakes
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <Link
                      href={`/quiz/generate?topicId=${topic.topicId}&subjectId=${topic.subjectId}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 transition-all self-start sm:self-auto cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Practice Now</span>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* STRONG TOPICS SECTION */}
          <div className="glass-card p-6 rounded-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-400" />
                <h3 className="font-bold text-white text-base">Strong Topics (High Mastery)</h3>
              </div>
              <span className="text-xs text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full font-semibold border border-emerald-500/20">
                Accuracy &ge; 85%
              </span>
            </div>

            {strongTopics.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-sm">
                Take more diagnostic quizzes to prove mastery in your strong subjects.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                {strongTopics.map((topic) => (
                  <div
                    key={topic.topicId}
                    className="p-4 rounded-xl bg-slate-900/60 border border-emerald-500/20 flex items-center justify-between"
                  >
                    <div>
                      <h4 className="text-sm font-bold text-white">{topic.topicName}</h4>
                      <p className="text-xs text-slate-400 mt-0.5">{topic.subjectName}</p>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-black text-emerald-400">{topic.accuracy}%</span>
                      <span className="block text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                        Mastered
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* TRANSPARENT PERSONALIZED RECOMMENDATIONS */}
          {recommendations.length > 0 && (
            <div className="glass-card p-6 rounded-2xl">
              <div className="flex items-center gap-2 pb-4 border-b border-slate-800">
                <Brain className="w-4 h-4 text-purple-400" />
                <h3 className="font-bold text-white text-base">Why PrepAI Recommends This</h3>
              </div>

              <div className="space-y-4 mt-4">
                {recommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-slate-900/50 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-400 uppercase tracking-wide">
                        {rec.actionTitle}
                      </span>
                      <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        {rec.priority} Priority
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      <strong>Reason:</strong> {rec.reason}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Upcoming Exam Countdown & Today's Study Tasks */}
        <div className="space-y-6">
          {/* UPCOMING EXAM COUNTDOWN CARD */}
          {upcomingExam ? (
            <div className="glass-card p-6 rounded-2xl border-indigo-500/30 relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                  Upcoming Exam
                </span>
                <Calendar className="w-4 h-4 text-slate-400" />
              </div>

              <h4 className="text-xl font-extrabold text-white">{upcomingExam.subjectName}</h4>
              <p className="text-xs text-slate-400 mt-1">
                Scheduled for {new Date(upcomingExam.examDate).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
              </p>

              {/* Countdown Gauge */}
              <div className="my-6 p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-around text-center">
                <div>
                  <span className="text-3xl font-black text-indigo-400">
                    {upcomingExam.daysRemaining}
                  </span>
                  <span className="block text-[10px] uppercase font-bold text-slate-400 mt-0.5">
                    Days Left
                  </span>
                </div>
                <div className="h-8 w-px bg-slate-800" />
                <div>
                  <span className="text-3xl font-black text-emerald-400">
                    {upcomingExam.targetScore}%
                  </span>
                  <span className="block text-[10px] uppercase font-bold text-slate-400 mt-0.5">
                    Target Score
                  </span>
                </div>
              </div>

              <Link
                href="/study-plan"
                className="w-full py-2.5 rounded-xl text-xs font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <span>View Full Exam Schedule</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ) : (
            <div className="glass-card p-6 rounded-2xl text-center">
              <Calendar className="w-8 h-8 text-slate-500 mx-auto mb-2" />
              <h4 className="text-sm font-bold text-white">No Exam Scheduled</h4>
              <p className="text-xs text-slate-400 mt-1 mb-4">
                Add an exam date to your subjects to unlock automated countdowns and pacing.
              </p>
              <Link
                href="/subjects"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white"
              >
                Add Subject Exam Date
              </Link>
            </div>
          )}

          {/* TODAY'S STUDY PLAN TASKS (Interactive Checklist) */}
          <div className="glass-card p-6 rounded-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-400" />
                <h3 className="font-bold text-white text-base">Today&apos;s Study Tasks</h3>
              </div>
              <Link
                href="/study-plan"
                className="text-xs font-semibold text-indigo-400 hover:underline"
              >
                Manage
              </Link>
            </div>

            {todayTasks.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                No tasks scheduled for today.{" "}
                <Link href="/study-plan" className="text-indigo-400 underline font-semibold">
                  Generate adaptive study plan
                </Link>
              </div>
            ) : (
              <div className="space-y-3 mt-4">
                {todayTasks.map((task) => {
                  const isDone = task.status === "completed";
                  const isUpdating = taskUpdating === task.id;

                  return (
                    <div
                      key={task.id}
                      onClick={() => !isUpdating && toggleTaskStatus(task.id, task.status)}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 select-none ${
                        isDone
                          ? "bg-slate-900/40 border-slate-800/60 opacity-60"
                          : "bg-slate-900/80 border-slate-700/60 hover:border-indigo-500/40"
                      }`}
                    >
                      <button
                        type="button"
                        className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors ${
                          isDone
                            ? "bg-emerald-500 text-white"
                            : "border border-slate-600 text-transparent hover:border-indigo-400"
                        }`}
                      >
                        {isUpdating ? (
                          <RefreshCw className="w-3 h-3 animate-spin text-slate-300" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5 fill-current" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-xs font-semibold leading-snug ${
                            isDone ? "line-through text-slate-400" : "text-slate-100"
                          }`}
                        >
                          {task.title}
                        </p>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1">
                          <span>{task.duration} mins</span>
                          <span>•</span>
                          <span className="capitalize">{task.taskType}</span>
                          <span>•</span>
                          <span
                            className={`font-semibold uppercase ${
                              task.priority === "high" ? "text-red-400" : "text-slate-400"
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
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
