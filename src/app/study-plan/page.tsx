"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import { CalendarCheck2, Check, Clock, Filter, RefreshCw, Sparkles, Zap } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/ui/primitives";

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
  const [loading, setLoading] = useState(true);

  const [filterType, setFilterType] = useState<string>("all");
  const [filterDay, setFilterDay] = useState<"all" | "today">("all");

  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [targetSubject, setTargetSubject] = useState("");
  const [targetExamDate, setTargetExamDate] = useState("");
  const [dailyHours, setDailyHours] = useState("2.5");
  const [generating, setGenerating] = useState(false);
  const [adaptationReason, setAdaptationReason] = useState<string | null>(null);

  const fetchPlan = useCallback(async (subId?: string) => {
    try {
      const url = subId ? `/api/study-plan?subjectId=${subId}` : "/api/study-plan";
      const [planRes, subRes] = await Promise.all([fetch(url), fetch("/api/subjects")]);

      if (planRes.ok) {
        const data = await planRes.json();
        setPlanInfo(data.studyPlan);
        setTasks(data.allTasks || []);
      }

      if (subRes.ok) {
        const data = await subRes.json();
        setSubjects(data.subjects);
        if (data.subjects.length > 0) {
          setTargetSubject((prev) => prev || data.subjects[0].id);
        }
      }
    } catch (err) {
      console.error("Fetch plan error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [planRes, subRes] = await Promise.all([
          fetch("/api/study-plan"),
          fetch("/api/subjects"),
        ]);

        if (!cancelled && planRes.ok) {
          const data = await planRes.json();
          setPlanInfo(data.studyPlan);
          setTasks(data.allTasks || []);
        }

        if (!cancelled && subRes.ok) {
          const data = await subRes.json();
          setSubjects(data.subjects);
          if (data.subjects.length > 0) {
            setTargetSubject((prev) => prev || data.subjects[0].id);
          }
        }
      } catch (err) {
        console.error("Fetch plan error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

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
          prev.map((t) =>
            t.id === taskId ? { ...t, status: nextStatus as "pending" | "completed" } : t
          )
        );
        if (planInfo) {
          const delta = nextStatus === "completed" ? 1 : -1;
          const newCompleted = Math.max(0, planInfo.completedCount + delta);
          setPlanInfo({
            ...planInfo,
            completedCount: newCompleted,
            progressPercent:
              planInfo.totalCount > 0 ? Math.round((newCompleted / planInfo.totalCount) * 100) : 0,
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
      <PageHeader
        title="Adaptive Study Plan"
        description="Dynamic schedules calibrated around weak topics, exam dates, and daily capacity."
        badge={<Badge variant="accent">Auto-Calibrating</Badge>}
        actions={
          <Button onClick={() => setShowGenerateModal(true)}>
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span>Generate / Re-optimize Plan</span>
          </Button>
        }
      />

      {(adaptationReason || planInfo) && (
        <Alert variant="info" title="Adaptive Prioritization">
          {adaptationReason ||
            "Completed quizzes automatically update task priority. Weak topics receive extra practice blocks while mastered topics shift to light maintenance."}
        </Alert>
      )}

      {planInfo && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="p-4">
            <span className="text-xs text-ink-muted">Target Subject</span>
            <p className="text-sm sm:text-base font-semibold text-ink mt-1 truncate">
              {planInfo.subjectName}
            </p>
          </Card>

          <Card className="p-4">
            <span className="text-xs text-ink-muted">Daily Capacity</span>
            <p className="text-sm sm:text-base font-semibold text-ink mt-1">
              {planInfo.availableHoursPerDay} hrs / day
            </p>
          </Card>

          <Card className="p-4">
            <span className="text-xs text-ink-muted">Completed</span>
            <p className="text-sm sm:text-base font-semibold text-success mt-1">
              {planInfo.completedCount} / {planInfo.totalCount} ({planInfo.progressPercent}%)
            </p>
          </Card>

          <Card className="p-4">
            <span className="text-xs text-ink-muted">Plan Status</span>
            <p className="text-sm sm:text-base font-semibold text-brand mt-1">Active</p>
          </Card>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-line">
        <div className="inline-flex p-1 rounded-xl bg-surface-secondary border border-line">
          <button
            type="button"
            onClick={() => setFilterDay("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              filterDay === "all" ? "bg-surface text-ink shadow-xs" : "text-ink-muted hover:text-ink"
            }`}
          >
            All Scheduled Days
          </button>
          <button
            type="button"
            onClick={() => setFilterDay("today")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              filterDay === "today" ? "bg-surface text-ink shadow-xs" : "text-ink-muted hover:text-ink"
            }`}
          >
            Today Only
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Filter className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
          {["all", "learn", "practice", "revise", "mock_test"].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer border ${
                filterType === t
                  ? "bg-brand-soft text-brand border-brand/25"
                  : "bg-surface text-ink-muted border-line hover:text-ink"
              }`}
            >
              {t.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>

      {/* Tasks Timeline */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={CalendarCheck2}
          title="No Study Plan Available Yet"
          description="Generate an adaptive study plan tailored to your syllabus topics, exam countdown, and daily study hours."
          action={
            <Button onClick={() => setShowGenerateModal(true)}>Generate Adaptive Plan</Button>
          }
        />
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
              <Card
                key={task.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isDone ? "opacity-65" : ""
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <button
                    type="button"
                    onClick={() => toggleTask(task.id, task.status)}
                    aria-label={isDone ? `Mark "${task.title}" pending` : `Mark "${task.title}" completed`}
                    className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 mt-0.5 border transition-colors cursor-pointer focus-ring ${
                      isDone
                        ? "bg-success border-success text-white"
                        : "border-line-strong bg-surface text-transparent hover:border-brand"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>

                  <div>
                    <h3
                      className={`text-sm font-semibold leading-snug ${
                        isDone ? "line-through text-ink-muted" : "text-ink"
                      }`}
                    >
                      {task.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mt-1.5">
                      <span className="font-medium text-ink">{taskDate}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        <span>{task.duration} mins</span>
                      </span>
                      <span>•</span>
                      <Badge variant="neutral" className="capitalize">
                        {task.taskType.replace("_", " ")}
                      </Badge>
                      <Badge
                        variant={
                          task.priority === "high"
                            ? "error"
                            : task.priority === "medium"
                            ? "warning"
                            : "neutral"
                        }
                        className="capitalize"
                      >
                        {task.priority} priority
                      </Badge>
                    </div>
                  </div>
                </div>

                <Link
                  href={`/quiz/generate?topicId=${task.topicId}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface-secondary hover:bg-line text-ink border border-line transition-colors self-end sm:self-center flex-shrink-0"
                >
                  <Zap className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                  <span>Practice Topic</span>
                </Link>
              </Card>
            );
          })}
        </div>
      )}

      {/* Generate Plan Modal */}
      <Modal
        isOpen={showGenerateModal}
        onClose={() => setShowGenerateModal(false)}
        title="Generate Adaptive Study Plan"
        subtitle="Balances weak topics, exam date, and daily study capacity."
      >
        <form onSubmit={handleGeneratePlan} className="space-y-4">
          <div>
            <label htmlFor="plan-subject" className="block text-xs font-medium text-ink mb-1.5">
              Subject
            </label>
            <Select
              id="plan-subject"
              value={targetSubject}
              onChange={(e) => setTargetSubject(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label htmlFor="plan-date" className="block text-xs font-medium text-ink mb-1.5">
              Exam Date
            </label>
            <Input
              id="plan-date"
              type="date"
              value={targetExamDate}
              onChange={(e) => setTargetExamDate(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="plan-hours" className="block text-xs font-medium text-ink mb-1.5">
              Available Study Hours per Day
            </label>
            <Input
              id="plan-hours"
              type="number"
              min="0.5"
              max="12"
              step="0.5"
              value={dailyHours}
              onChange={(e) => setDailyHours(e.target.value)}
            />
          </div>

          <div className="pt-4 flex items-center justify-end gap-2.5 border-t border-line">
            <Button type="button" variant="ghost" onClick={() => setShowGenerateModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={generating}>
              {generating ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{generating ? "Calibrating Plan..." : "Generate Plan"}</span>
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
