"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";
import { AlertTriangle, CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Select,
  Skeleton,
} from "@/components/ui/primitives";

interface MistakeItem {
  questionId: string;
  questionText: string;
  subjectId: string;
  subjectName: string;
  topicId: string;
  topicName: string;
  difficulty: string;
  type: string;
  options: string[];
  lastSelectedAnswer: string;
  correctAnswer: string;
  explanation: string;
  mistakeCount: number;
}

export default function MistakesPage() {
  const router = useRouter();
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedDifficulty, setSelectedDifficulty] = useState("all");
  const [practicing, setPracticing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/mistakes");
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setMistakes(data.mistakes || []);
        }
      } catch (err) {
        console.error("Fetch mistakes error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredMistakes = mistakes.filter((m) => {
    if (selectedSubject !== "all" && m.subjectName !== selectedSubject) return false;
    if (
      selectedDifficulty !== "all" &&
      m.difficulty.toLowerCase() !== selectedDifficulty.toLowerCase()
    ) {
      return false;
    }
    return true;
  });

  const handlePracticeMistakes = async () => {
    if (filteredMistakes.length === 0) return;
    setPracticing(true);

    try {
      const questionIds = filteredMistakes.map((m) => m.questionId);
      const res = await fetch("/api/mistakes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionIds }),
      });

      const data = await res.json();
      if (res.ok) {
        router.push(`/quiz/${data.quizId}`);
      }
    } catch (err) {
      console.error("Practice mistakes error:", err);
    } finally {
      setPracticing(false);
    }
  };

  const availableSubjects = Array.from(new Set(mistakes.map((m) => m.subjectName)));

  return (
    <DashboardLayout>
      <PageHeader
        title="Mistake Review"
        description="Analyze missed questions, review explanations, and re-practice recurring errors."
        badge={<Badge variant="error">{mistakes.length} Missed Questions</Badge>}
        actions={
          mistakes.length > 0 ? (
            <Button
              onClick={handlePracticeMistakes}
              disabled={practicing || filteredMistakes.length === 0}
            >
              {practicing ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Practice My Mistakes ({filteredMistakes.length})</span>
            </Button>
          ) : undefined
        }
      />

      {/* Filter Bar */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="mistake-sub" className="text-xs font-medium text-ink-muted">
              Subject:
            </label>
            <Select
              id="mistake-sub"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="w-auto py-1.5 text-xs"
            >
              <option value="all">All Subjects</option>
              {availableSubjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="mistake-diff" className="text-xs font-medium text-ink-muted">
              Difficulty:
            </label>
            <Select
              id="mistake-diff"
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="w-auto py-1.5 text-xs"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </Select>
          </div>
        </div>

        <span className="text-xs text-ink-muted">
          Showing {filteredMistakes.length} of {mistakes.length} mistakes
        </span>
      </Card>

      {/* Mistakes List */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44" />
          ))}
        </div>
      ) : filteredMistakes.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="No Mistakes Recorded"
          description="You do not have any incorrect answers matching the current filters. Take quizzes to build your review log."
        />
      ) : (
        <div className="space-y-4">
          {filteredMistakes.map((m, idx) => (
            <Card key={m.questionId} className="p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-ink-muted">Question {idx + 1}</span>
                  <Badge variant="accent">{m.subjectName}</Badge>
                  <Badge variant="neutral">{m.topicName}</Badge>
                  <Badge variant="neutral" className="uppercase">
                    {m.difficulty}
                  </Badge>
                </div>

                {m.mistakeCount >= 2 && (
                  <Badge variant="warning">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    <span>Missed {m.mistakeCount} times</span>
                  </Badge>
                )}
              </div>

              <h3 className="text-sm sm:text-base font-semibold text-ink leading-snug">
                {m.questionText}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-danger-soft border border-danger/25">
                  <span className="text-danger block text-[11px] font-semibold uppercase mb-1">
                    Your Answer
                  </span>
                  <span className="text-ink font-medium">{m.lastSelectedAnswer}</span>
                </div>

                <div className="p-3.5 rounded-xl bg-success-soft border border-success/25">
                  <span className="text-success block text-[11px] font-semibold uppercase mb-1">
                    Correct Answer
                  </span>
                  <span className="text-ink font-medium">{m.correctAnswer}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-surface-secondary border border-line text-xs text-ink-muted leading-relaxed">
                <strong className="text-ink block mb-1">Explanation</strong>
                {m.explanation}
              </div>
            </Card>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
