"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";
import confetti from "canvas-confetti";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  Sparkles,
  XCircle,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  ProgressBar,
  Skeleton,
} from "@/components/ui/primitives";

interface QuestionItem {
  id: string;
  order: number;
  questionText: string;
  type: string;
  difficulty: string;
  options: string[];
  topicId: string;
  topicName: string;
}

interface QuizData {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  questions: QuestionItem[];
}

interface EvaluatedAnswer {
  questionId: string;
  questionText: string;
  topicName: string;
  difficulty: string;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  explanation: string;
}

interface TopicResult {
  topicId: string;
  topicName: string;
  correct: number;
  total: number;
  accuracy: number;
  status: "weak" | "needs_improvement" | "good" | "strong";
}

interface SubmissionResults {
  score: number;
  totalQuestions: number;
  accuracy: number;
  topicResults: TopicResult[];
  difficultyBreakdown: Record<string, { correct: number; total: number }>;
  evaluatedAnswers: EvaluatedAnswer[];
  adaptivePlanUpdated: boolean;
  celebrate: boolean;
}

export default function QuizTakingPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const { id } = use(params);

  const [quiz, setQuiz] = useState<QuizData | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [startedAt] = useState(() => new Date().toISOString());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<SubmissionResults | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/quiz/${id}`);
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) setQuiz(data.quiz);
        } else {
          router.push("/quiz/generate");
        }
      } catch (err) {
        console.error("Fetch quiz error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  useEffect(() => {
    if (results) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [results]);

  const handleSelectOption = (questionId: string, option: string) => {
    setSelectedAnswers((prev) => ({
      ...prev,
      [questionId]: option,
    }));
  };

  const handleSubmit = async () => {
    if (!quiz) return;
    const answeredCount = Object.keys(selectedAnswers).length;
    if (answeredCount < quiz.questions.length) {
      if (
        !confirm(
          `You have answered ${answeredCount} of ${quiz.questions.length} questions. Submit anyway?`
        )
      ) {
        return;
      }
    }

    setSubmitting(true);
    try {
      const formattedAnswers = quiz.questions.map((q) => ({
        questionId: q.id,
        selectedAnswer: selectedAnswers[q.id] || "No Answer",
        timeTaken: Math.round(elapsedSeconds / quiz.questions.length),
      }));

      const res = await fetch(`/api/quiz/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: formattedAnswers, startedAt }),
      });

      if (res.ok) {
        const data: SubmissionResults = await res.json();
        setResults(data);
        if (data.celebrate) {
          try {
            confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 } });
          } catch {}
        }
      }
    } catch (err) {
      console.error("Submit quiz error:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="max-w-3xl mx-auto space-y-4">
          <Skeleton className="h-16" />
          <Skeleton className="h-80" />
        </div>
      </DashboardLayout>
    );
  }

  if (!quiz || quiz.questions.length === 0) {
    return (
      <DashboardLayout>
        <Card className="p-12 text-center max-w-lg mx-auto space-y-3">
          <p className="text-sm text-ink-muted">Quiz not found or contains no questions.</p>
          <Link href="/quiz/generate" className="text-sm font-medium text-brand hover:underline">
            Generate a New Quiz
          </Link>
        </Card>
      </DashboardLayout>
    );
  }

  if (results) {
    return (
      <DashboardLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          <Card className="p-6 sm:p-8 text-center space-y-4">
            <Badge variant="accent">
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Assessment Completed</span>
            </Badge>

            <h1 className="text-2xl sm:text-3xl font-semibold text-ink tracking-tight">
              Score: {results.score} / {results.totalQuestions} ({results.accuracy}%)
            </h1>

            <p className="text-sm text-ink-muted max-w-lg mx-auto leading-relaxed">
              {results.accuracy >= 85
                ? "Strong mastery recorded. Repetition priority for these topics has been lowered."
                : results.accuracy >= 70
                ? "Good performance. Review the explanations below to close remaining edge-case gaps."
                : "Weak areas detected. Extra revision blocks have been prioritized in your study plan."}
            </p>

            {results.adaptivePlanUpdated && (
              <div className="max-w-md mx-auto">
                <Alert variant="success">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Sparkles className="w-3.5 h-3.5 text-success" aria-hidden="true" />
                    Adaptive study plan recalibrated based on this attempt.
                  </span>
                </Alert>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/mistakes"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-warning-soft text-warning border border-warning/25 hover:opacity-90"
              >
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Review Mistakes</span>
              </Link>

              <Link
                href="/study-plan"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-brand hover:bg-brand-hover text-white"
              >
                <span>View Study Plan</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>

              <Link
                href="/quiz/generate"
                className="inline-flex items-center px-4 py-2 rounded-xl text-xs font-medium bg-surface-secondary hover:bg-line text-ink border border-line"
              >
                Take Another Quiz
              </Link>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold text-ink">Topic-Wise Breakdown</h2>
              <div className="space-y-3">
                {results.topicResults.map((t) => (
                  <div
                    key={t.topicId}
                    className="p-3 rounded-xl bg-surface-secondary border border-line space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-medium text-ink truncate">{t.topicName}</span>
                      <Badge
                        variant={
                          t.status === "weak"
                            ? "error"
                            : t.status === "strong"
                            ? "success"
                            : "accent"
                        }
                      >
                        {t.status.replace("_", " ")} ({t.accuracy}%)
                      </Badge>
                    </div>
                    <ProgressBar
                      value={t.accuracy}
                      tone={
                        t.status === "weak" ? "error" : t.status === "strong" ? "success" : "brand"
                      }
                      label={t.topicName}
                    />
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <h2 className="text-sm font-semibold text-ink">Difficulty Breakdown</h2>
              <div className="grid grid-cols-3 gap-2.5">
                {Object.entries(results.difficultyBreakdown).map(([diff, val]) => {
                  const acc = val.total > 0 ? Math.round((val.correct / val.total) * 100) : 0;
                  return (
                    <div
                      key={diff}
                      className="p-3 rounded-xl bg-surface-secondary border border-line text-center"
                    >
                      <span className="text-[11px] font-medium text-ink-muted uppercase">
                        {diff}
                      </span>
                      <p className="text-lg font-semibold text-ink mt-1">{acc}%</p>
                      <span className="text-[11px] text-ink-muted">
                        {val.correct}/{val.total} correct
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>

          <Card className="p-6 space-y-5">
            <h2 className="text-base font-semibold text-ink pb-3 border-b border-line">
              Detailed Question Explanations ({results.evaluatedAnswers.length})
            </h2>

            <div className="space-y-4">
              {results.evaluatedAnswers.map((ea, idx) => (
                <div
                  key={ea.questionId}
                  className={`p-4 sm:p-5 rounded-xl border ${
                    ea.isCorrect
                      ? "bg-success-soft/40 border-success/30"
                      : "bg-danger-soft/40 border-danger/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink-muted">Question {idx + 1}</span>
                    <Badge variant={ea.isCorrect ? "success" : "error"}>
                      {ea.isCorrect ? (
                        <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        <XCircle className="w-3 h-3" aria-hidden="true" />
                      )}
                      <span>{ea.isCorrect ? "Correct" : "Incorrect"}</span>
                    </Badge>
                  </div>

                  <h3 className="text-sm font-semibold text-ink mt-2 mb-3 leading-snug">
                    {ea.questionText}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-3">
                    <div className="p-3 rounded-lg bg-surface border border-line">
                      <span className="text-ink-muted block text-[11px] font-medium uppercase">
                        Your Answer
                      </span>
                      <span
                        className={`font-semibold ${
                          ea.isCorrect ? "text-success" : "text-danger"
                        }`}
                      >
                        {ea.selectedAnswer}
                      </span>
                    </div>

                    <div className="p-3 rounded-lg bg-surface border border-line">
                      <span className="text-ink-muted block text-[11px] font-medium uppercase">
                        Correct Answer
                      </span>
                      <span className="font-semibold text-success">{ea.correctAnswer}</span>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-surface border border-line text-xs text-ink-muted leading-relaxed">
                    <strong className="text-ink block mb-0.5">Explanation</strong>
                    {ea.explanation}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </DashboardLayout>
    );
  }

  const currentQ = quiz.questions[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / quiz.questions.length) * 100);

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Quiz Header & Timer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-semibold text-brand uppercase tracking-wider">
              {quiz.subjectName}
            </span>
            <h1 className="text-lg sm:text-xl font-semibold text-ink">{quiz.title}</h1>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface border border-line text-ink text-xs font-mono font-semibold self-start sm:self-auto">
            <Clock className="w-3.5 h-3.5 text-warning" aria-hidden="true" />
            <span>{formatTimer(elapsedSeconds)}</span>
          </div>
        </div>

        {/* Progress Bar & Question Palette */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-ink-muted">
            <span>
              Question {currentIndex + 1} of {quiz.questions.length}
            </span>
            <span>{progressPercent}%</span>
          </div>

          <ProgressBar value={progressPercent} tone="brand" label="Quiz question progress" />

          <div className="flex items-center gap-1.5 flex-wrap pt-1" role="navigation" aria-label="Question palette">
            {quiz.questions.map((q, idx) => {
              const isAnswered = !!selectedAnswers[q.id];
              const isCurrent = idx === currentIndex;

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  aria-label={`Question ${idx + 1}${isAnswered ? " (answered)" : ""}`}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer focus-ring border ${
                    isCurrent
                      ? "bg-brand text-white border-brand"
                      : isAnswered
                      ? "bg-success-soft text-success border-success/35"
                      : "bg-surface text-ink-muted border-line hover:text-ink"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* Current Question Card */}
        <Card className="p-6 sm:p-7 space-y-6">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <Badge variant="neutral">{currentQ.topicName}</Badge>
            <span className="text-xs text-ink-muted capitalize">
              Difficulty: <strong className="text-ink">{currentQ.difficulty}</strong>
            </span>
          </div>

          <h2 className="text-base sm:text-lg font-semibold text-ink leading-relaxed">
            {currentQ.questionText}
          </h2>

          <div className="space-y-2.5" role="radiogroup" aria-label="Answer choices">
            {currentQ.options.map((opt, oIdx) => {
              const isSelected = selectedAnswers[currentQ.id] === opt;
              const optionLetters = ["A", "B", "C", "D"];

              return (
                <button
                  key={oIdx}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => handleSelectOption(currentQ.id, opt)}
                  className={`w-full p-3.5 sm:p-4 rounded-xl text-left text-xs sm:text-sm font-medium transition-colors flex items-center gap-3 border cursor-pointer focus-ring ${
                    isSelected
                      ? "bg-brand-soft border-brand text-ink"
                      : "bg-surface-secondary border-line text-ink hover:border-line-strong"
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-semibold text-xs flex-shrink-0 border ${
                      isSelected
                        ? "bg-brand text-white border-brand"
                        : "bg-surface text-ink-muted border-line"
                    }`}
                  >
                    {optionLetters[oIdx] || oIdx + 1}
                  </span>
                  <span className="flex-1 leading-relaxed">{opt}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-5 border-t border-line flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Previous</span>
            </Button>

            {currentIndex < quiz.questions.length - 1 ? (
              <Button
                type="button"
                onClick={() =>
                  setCurrentIndex((prev) => Math.min(quiz.questions.length - 1, prev + 1))
                }
              >
                <span>Next Question</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            ) : (
              <Button type="button" onClick={handleSubmit} disabled={submitting}>
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Submit Assessment</span>
              </Button>
            )}
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
}
