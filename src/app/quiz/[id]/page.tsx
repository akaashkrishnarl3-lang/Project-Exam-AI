"use client";

import { useState, useEffect, use, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";
import confetti from "canvas-confetti";
import {
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowRight,
  ArrowLeft,
  Clock,
  Award,
  Zap,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  Loader2,
} from "lucide-react";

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
  const [startedAt] = useState(new Date().toISOString());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<SubmissionResults | null>(null);

  const fetchQuiz = useCallback(async () => {
    try {
      const res = await fetch(`/api/quiz/${id}`);
      if (res.ok) {
        const data = await res.json();
        setQuiz(data.quiz);
      } else {
        router.push("/quiz/generate");
      }
    } catch (err) {
      console.error("Fetch quiz error:", err);
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    fetchQuiz();
  }, [fetchQuiz]);

  // Elapsed timer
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
      if (!confirm(`You have answered ${answeredCount} of ${quiz.questions.length} questions. Submit anyway?`)) {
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
        body: JSON.stringify({
          answers: formattedAnswers,
          startedAt,
        }),
      });

      if (res.ok) {
        const data: SubmissionResults = await res.json();
        setResults(data);

        // Fire celebratory confetti if student did well
        if (data.celebrate) {
          try {
            confetti({
              particleCount: 80,
              spread: 70,
              origin: { y: 0.6 },
            });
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
        <div className="max-w-3xl mx-auto glass-card p-12 text-center rounded-2xl animate-pulse">
          <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mx-auto mb-3" />
          <p className="text-slate-400 text-sm">Loading quiz questions...</p>
        </div>
      </DashboardLayout>
    );
  }

  if (!quiz || quiz.questions.length === 0) {
    return (
      <DashboardLayout>
        <div className="glass-card p-12 text-center rounded-2xl">
          <p className="text-slate-400">Quiz not found or has no questions.</p>
          <Link href="/quiz/generate" className="text-indigo-400 underline text-sm mt-3 inline-block">
            Generate New Quiz
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  // -------------------------------------------------------------
  // POST-SUBMISSION RESULTS VIEW (Section 10)
  // -------------------------------------------------------------
  if (results) {
    return (
      <DashboardLayout>
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Result Banner */}
          <div className="glass-card p-6 md:p-8 rounded-2xl text-center space-y-4 border border-indigo-500/30 relative overflow-hidden">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-bold border border-indigo-500/40">
              <Award className="w-3.5 h-3.5" />
              <span>Assessment Completed</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              You scored {results.score} / {results.totalQuestions} ({results.accuracy}%)
            </h1>

            <p className="text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
              {results.accuracy >= 85
                ? "Outstanding mastery! Your performance has lowered the repetition priority for this topic."
                : results.accuracy >= 70
                ? "Good performance! Keep reviewing explanations to eliminate remaining edge-case errors."
                : "Weak areas detected. The adaptive study plan has shifted extra revision hours toward this topic."}
            </p>

            {results.adaptivePlanUpdated && (
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>Adaptive study plan automatically recalibrated!</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/mistakes"
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 flex items-center gap-2"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Review Mistakes</span>
              </Link>

              <Link
                href="/study-plan"
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 flex items-center gap-2"
              >
                <span>View Adapted Study Plan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>

              <Link
                href="/quiz/generate"
                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200"
              >
                <span>Take Another Quiz</span>
              </Link>
            </div>
          </div>

          {/* Topic-Wise & Difficulty-Wise Performance (Section 10) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Topic Performance */}
            <div className="glass-card p-5 rounded-2xl">
              <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                <span>Topic-Wise Breakdown</span>
              </h3>
              <div className="space-y-3">
                {results.topicResults.map((t) => (
                  <div key={t.topicId} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-bold text-slate-200">{t.topicName}</span>
                      <span
                        className={`font-extrabold uppercase text-[10px] px-2 py-0.5 rounded ${
                          t.status === "weak"
                            ? "bg-red-500/20 text-red-300"
                            : t.status === "strong"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : "bg-indigo-500/20 text-indigo-300"
                        }`}
                      >
                        {t.status.replace("_", " ")} ({t.accuracy}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden mt-1.5">
                      <div
                        className={`h-1.5 rounded-full ${
                          t.status === "weak" ? "bg-red-500" : t.status === "strong" ? "bg-emerald-500" : "bg-indigo-500"
                        }`}
                        style={{ width: `${t.accuracy}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Difficulty Performance */}
            <div className="glass-card p-5 rounded-2xl">
              <h3 className="text-sm font-bold text-white mb-3">Difficulty Breakdown</h3>
              <div className="grid grid-cols-3 gap-2">
                {Object.entries(results.difficultyBreakdown).map(([diff, val]) => {
                  const acc = val.total > 0 ? Math.round((val.correct / val.total) * 100) : 0;
                  return (
                    <div key={diff} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-center">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">{diff}</span>
                      <p className="text-lg font-black text-white mt-1">{acc}%</p>
                      <span className="text-[10px] text-slate-500">{val.correct}/{val.total} correct</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Comprehensive Question Answers & Explanations (Section 10) */}
          <div className="glass-card p-6 md:p-8 rounded-2xl space-y-6">
            <h3 className="text-base font-bold text-white pb-3 border-b border-slate-800">
              Detailed Question Explanations ({results.evaluatedAnswers.length})
            </h3>

            <div className="space-y-5">
              {results.evaluatedAnswers.map((ea, idx) => (
                <div
                  key={ea.questionId}
                  className={`p-5 rounded-xl border ${
                    ea.isCorrect
                      ? "bg-emerald-950/20 border-emerald-500/30"
                      : "bg-red-950/20 border-red-500/30"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-xs font-bold text-slate-400">Question {idx + 1}</span>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                        ea.isCorrect ? "text-emerald-300 bg-emerald-500/10" : "text-red-300 bg-red-500/10"
                      }`}
                    >
                      {ea.isCorrect ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                      <span>{ea.isCorrect ? "Correct" : "Incorrect"}</span>
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-white mt-2 mb-3 leading-snug">
                    {ea.questionText}
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs mb-3">
                    <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800">
                      <span className="text-slate-400 block text-[10px] font-semibold uppercase">Your Answer</span>
                      <span className={`font-semibold ${ea.isCorrect ? "text-emerald-300" : "text-red-300"}`}>
                        {ea.selectedAnswer}
                      </span>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800">
                      <span className="text-slate-400 block text-[10px] font-semibold uppercase">Correct Answer</span>
                      <span className="font-semibold text-emerald-300">{ea.correctAnswer}</span>
                    </div>
                  </div>

                  {/* Educational Explanation */}
                  <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                    <strong className="text-indigo-400 block mb-1">Explanation:</strong>
                    {ea.explanation}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  // -------------------------------------------------------------
  // ACTIVE QUIZ TAKING INTERFACE (Section 10)
  // -------------------------------------------------------------
  const currentQ = quiz.questions[currentIndex];
  const progressPercent = Math.round(((currentIndex + 1) / quiz.questions.length) * 100);

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Quiz Header & Timer */}
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
              {quiz.subjectName}
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-white">{quiz.title}</h2>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 text-xs font-mono font-bold">
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>{formatTimer(elapsedSeconds)}</span>
          </div>
        </div>

        {/* Progress Bar & Question Palette */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Question {currentIndex + 1} of {quiz.questions.length}</span>
            <span>{progressPercent}% Completed</span>
          </div>

          <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className="bg-gradient-to-r from-indigo-500 to-purple-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Question palette jump buttons */}
          <div className="flex items-center gap-1.5 flex-wrap pt-1">
            {quiz.questions.map((q, idx) => {
              const isAnswered = !!selectedAnswers[q.id];
              const isCurrent = idx === currentIndex;

              return (
                <button
                  key={q.id}
                  onClick={() => setCurrentIndex(idx)}
                  className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    isCurrent
                      ? "bg-indigo-600 text-white ring-2 ring-indigo-400"
                      : isAnswered
                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      : "bg-slate-900 text-slate-400 border border-slate-800 hover:border-slate-700"
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>

        {/* Current Question Card */}
        <div className="glass-card p-6 md:p-8 rounded-2xl space-y-6">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {currentQ.topicName}
            </span>
            <span className="text-xs font-semibold text-slate-400 capitalize">
              Difficulty: <strong className="text-slate-200">{currentQ.difficulty}</strong>
            </span>
          </div>

          <h3 className="text-base sm:text-lg font-bold text-white leading-relaxed">
            {currentQ.questionText}
          </h3>

          {/* Options */}
          <div className="space-y-3">
            {currentQ.options.map((opt, oIdx) => {
              const isSelected = selectedAnswers[currentQ.id] === opt;
              const optionLetters = ["A", "B", "C", "D"];

              return (
                <button
                  key={oIdx}
                  onClick={() => handleSelectOption(currentQ.id, opt)}
                  className={`w-full p-4 rounded-xl text-left text-xs sm:text-sm font-medium transition-all flex items-center gap-3 border cursor-pointer ${
                    isSelected
                      ? "bg-indigo-600/20 border-indigo-500 text-white shadow-md shadow-indigo-600/10"
                      : "bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-850"
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0 transition-colors ${
                      isSelected
                        ? "bg-indigo-600 text-white"
                        : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {optionLetters[oIdx] || oIdx + 1}
                  </span>
                  <span className="flex-1">{opt}</span>
                </button>
              );
            })}
          </div>

          {/* Next / Previous & Submit Controls */}
          <div className="pt-6 border-t border-slate-800 flex items-center justify-between">
            <button
              onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
              disabled={currentIndex === 0}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 border border-slate-800 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            {currentIndex < quiz.questions.length - 1 ? (
              <button
                onClick={() => setCurrentIndex((prev) => Math.min(quiz.questions.length - 1, prev + 1))}
                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 flex items-center gap-1.5 shadow-md shadow-indigo-600/20 cursor-pointer"
              >
                <span>Next Question</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 flex items-center gap-1.5 shadow-lg shadow-emerald-600/20 cursor-pointer disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>Submit Assessment</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
