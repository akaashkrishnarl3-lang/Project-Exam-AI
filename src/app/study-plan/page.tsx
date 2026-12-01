"use client";

import { useState, useEffect, useCallback } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  CalendarCheck2,
  Clock,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Plus,
  RefreshCw,
  BookOpen,
  ArrowRight,
  Filter,
  Check,
  Zap,
} from "lucide-react";
import Link from "next/link";

interface StudyTask {
  id: string;
  studyPlanId: string;
  topicId: string;
  title: string;
  date: string;
  duration: number;
  taskType: "learn" | "revise" | "practice" | "mock_test";
  priority: "high" | "medium" | "low";
  status: "pending" | "completed" | "skipped";
  topic: { id: string; name: string };
}

interface StudyPlanInfo {
  id: string;
  subjectId: string;
  subjectName: string;
  examDate?: string;
  availableHoursPerDay: number;
  preferredDays: string;
  completedCount: number;
  totalCount: number;
  progressPercent: number;
}

interface Subject {
  id: string;
  name: string;
  examDate?: string;
}

export default function StudyPlanPage() {
  const [planInfo, setPlanInfo] = useState<StudyPlanInfo | null>(null);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState("");
  const [loading, setLoading] = useState(true);

  // Filter
  const [filterType, setFilterType] = useState<string>("all");
  const [filterDay, setFilterDay] = useState<"all" | "today">("all");

  // Re-generate modal
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [targetSubject, setTargetSubject] = useState("");
  const [targetExamDate, setTargetExamDate] = useState("");
  const [dailyHours, setDailyHours] = useState("2.5");
  const [generating, setGenerating] = useState(false);
  const [adaptationReason, setAdaptationReason] = useState<string | null>(null);

  const fetchPlan = useCallback(async (subId?: string) => {
    try {
      const url = subId ? `/api/study-plan?subjectId=${subId}` : "/api/study-plan";
      const [planRes, subRes] = await Promise.all([
        fetch(url),
        fetch("/api/subjects"),
      ]);

      if (planRes.ok) {
        const data = await planRes.json();
        setPlanInfo(data.studyPlan);
        setTasks(data.allTasks || []);
      }

      if (subRes.ok) {
        const data = await subRes.json();
        setSubjects(data.subjects);
        if (data.subjects.length > 0 && !targetSubject) {
          setTargetSubject(data.subjects[0].id);
        }
      }
    } catch (err) {
      console.error("Fetch plan error:", err);
    } finally {
      setLoading(false);
    }
  }, [targetSubject]);

  useEffect(() => {
    fetchPlan();
  }, [fetchPlan]);

  const toggleTask = async (taskId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "completed" ? "pending" : "completed";
    try {
      const res = await fetch("/api/study-plan", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId, status: nextStatus }),
      });

      if (res.ok) {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus as "pending" | "completed" } : t))
        );
        if (planInfo) {
          const delta = nextStatus === "completed" ? 1 : -1;
          const newCompleted = Math.max(0, planInfo.completedCount + delta);
          setPlanInfo({
            ...planInfo,
            completedCount: newCompleted,
            progressPercent: planInfo.totalCount > 0 ? Math.round((newCompleted / planInfo.totalCount) * 100) : 0,
          });
        }
      }
    } catch (err) {
      console.error("Toggle task error:", err);
    }
  };

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetSubject) return;

    setGenerating(true);
    try {
      const res = await fetch("/api/study-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: targetSubject,
          examDate: targetExamDate || null,
          availableHoursPerDay: parseFloat(dailyHours) || 2.0,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setAdaptationReason(data.adaptationReason);
        setShowGenerateModal(false);
        fetchPlan(targetSubject);
      }
    } catch (err) {
      console.error("Generate plan error:", err);
    } finally {
      setGenerating(false);
    }
  };

  const todayStr = new Date().toISOString().split("T")[0];

  const filteredTasks = tasks.filter((t) => {
    if (filterType !== "all" && t.taskType !== filterType) return false;
    if (filterDay === "today" && t.date.split("T")[0] !== todayStr) return false;
    return true;
  });

  return (
    <DashboardLayout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <span>Adaptive Study Plan</span>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              Auto-Calibrating
            </span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Dynamic schedules that prioritize your weakest topics and reduce redundant drills.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowGenerateModal(true)}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate / Re-optimize Plan</span>
          </button>
        </div>
      </div>

      {/* ADAPTIVE REASON BANNER (Section 14) */}
      {(adaptationReason || planInfo) && (
        <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-950/40 to-slate-900 border border-indigo-500/30 flex items-start gap-3">
          <Sparkles className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-slate-300 leading-relaxed">
            <strong className="text-white block mb-0.5">How this plan adapts to you:</strong>
            {adaptationReason ||
              "Your study plan continuously scans completed quizzes. When you miss questions, related topics automatically jump to HIGH priority and receive extra practice blocks. Mastered topics shift to light maintenance."}
          </div>
        </div>
      )}

      {/* OVERVIEW PROGRESS CARD */}
      {planInfo && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="glass-card p-4 rounded-xl">
            <span className="text-xs text-slate-400">Target Subject</span>
            <p className="text-base font-bold text-white mt-1">{planInfo.subjectName}</p>
          </div>

          <div className="glass-card p-4 rounded-xl">
            <span className="text-xs text-slate-400">Daily Study Capacity</span>
            <p className="text-base font-bold text-white mt-1">{planInfo.availableHoursPerDay} Hours / Day</p>
          </div>

          <div className="glass-card p-4 rounded-xl">
            <span className="text-xs text-slate-400">Tasks Completed</span>
            <p className="text-base font-bold text-emerald-400 mt-1">
              {planInfo.completedCount} / {planInfo.totalCount} ({planInfo.progressPercent}%)
            </p>
          </div>

          <div className="glass-card p-4 rounded-xl">
            <span className="text-xs text-slate-400">Plan Status</span>
            <p className="text-base font-bold text-indigo-400 mt-1">Active & Calibrating</p>
          </div>
        </div>
      )}

      {/* FILTER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterDay("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filterDay === "all" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            All Scheduled Days
          </button>
          <button
            onClick={() => setFilterDay("today")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              filterDay === "today" ? "bg-indigo-600 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            Today Only
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-slate-500" />
          {["all", "learn", "practice", "revise", "mock_test"].map((t) => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-all cursor-pointer ${
                filterType === t
                  ? "bg-slate-800 text-indigo-300 border border-indigo-500/40"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              {t.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {/* TASKS TIMELINE */}
      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-slate-800/40" />
          ))}
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="glass-card p-12 text-center rounded-2xl">
          <CalendarCheck2 className="w-12 h-12 text-slate-500 mx-auto mb-3" />
          <h3 className="text-base font-bold text-white">No Study Tasks Found</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1 mb-6">
            Generate an adaptive study plan tailored to your weak topics, exam countdown, and daily capacity.
          </p>
          <button
            onClick={() => setShowGenerateModal(true)}
            className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30"
          >
            Generate Adaptive Plan
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const isDone = task.status === "completed";
            const taskDate = new Date(task.date).toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
            });

            return (
              <div
                key={task.id}
                className={`p-4 rounded-2xl glass-card transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isDone ? "opacity-60 bg-slate-900/40" : "hover:border-indigo-500/40"
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <button
                    onClick={() => toggleTask(task.id, task.status)}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 transition-colors cursor-pointer ${
                      isDone
                        ? "bg-emerald-500 text-white"
                        : "border border-slate-600 hover:border-indigo-400 text-transparent"
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </button>

                  <div>
                    <h4
                      className={`text-sm font-bold leading-snug ${
                        isDone ? "line-through text-slate-400" : "text-white"
                      }`}
                    >
                      {task.title}
                    </h4>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
                      <span className="font-semibold text-slate-300">{taskDate}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-500" />
                        <span>{task.duration} mins</span>
                      </span>
                      <span>•</span>
                      <span className="capitalize px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-semibold text-slate-300">
                        {task.taskType.replace("_", " ")}
                      </span>
                      <span>•</span>
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          task.priority === "high"
                            ? "text-red-400"
                            : task.priority === "medium"
                            ? "text-amber-400"
                            : "text-slate-400"
                        }`}
                      >
                        {task.priority} Priority
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <Link
                    href={`/quiz/generate?topicId=${task.topicId}`}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex items-center gap-1.5 transition-all"
                  >
                    <Zap className="w-3 h-3" />
                    <span>Practice Topic</span>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* GENERATE PLAN MODAL */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg glass-card p-6 md:p-8 rounded-2xl shadow-2xl relative border border-slate-700">
            <h3 className="text-xl font-bold text-white mb-1">Generate Adaptive Study Plan</h3>
            <p className="text-xs text-slate-400 mb-6">
              AI balances your weak topics, exam date, and daily study capacity.
            </p>

            <form onSubmit={handleGeneratePlan} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Subject</label>
                <select
                  value={targetSubject}
                  onChange={(e) => setTargetSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-medium text-slate-100 focus:border-indigo-500 outline-none"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Exam Date</label>
                <input
                  type="date"
                  value={targetExamDate}
                  onChange={(e) => setTargetExamDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Available Study Hours per Day
                </label>
                <input
                  type="number"
                  min="0.5"
                  max="12"
                  step="0.5"
                  value={dailyHours}
                  onChange={(e) => setDailyHours(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={generating}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 disabled:opacity-50"
                >
                  {generating ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{generating ? "Calibrating Plan..." : "Generate Adaptive Plan"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
