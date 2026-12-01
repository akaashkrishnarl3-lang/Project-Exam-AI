"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";
import {
  AlertTriangle,
  Zap,
  CheckCircle2,
  XCircle,
  Filter,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";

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

  // Filters (Section 16: Subject, Topic, Difficulty)
  const [selectedSubject, setSelectedSubject] = useState("all");
  const [selectedDifficulty, setSelectedDifficulty] = useState("all");

  const [practicing, setPracticing] = useState(false);

  const fetchMistakes = useCallback(async () => {
    try {
      const res = await fetch("/api/mistakes");
      if (res.ok) {
        const data = await res.json();
        setMistakes(data.mistakes);
      }
    } catch (err) {
      console.error("Fetch mistakes error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMistakes();
  }, [fetchMistakes]);

  // "Practice My Mistakes" action (Section 16)
  const handlePracticeMistakes = async () => {
    if (mistakes.length === 0) return;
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

  const filteredMistakes = mistakes.filter((m) => {
    if (selectedSubject !== "all" && m.subjectName !== selectedSubject) return false;
    if (selectedDifficulty !== "all" && m.difficulty.toLowerCase() !== selectedDifficulty.toLowerCase()) return false;
    return true;
  });

  const availableSubjects = Array.from(new Set(mistakes.map((m) => m.subjectName)));

  return (
    <DashboardLayout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <span>Mistake Review</span>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">
              {mistakes.length} Missed Questions
            </span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Analyze your errors, study explanations, and generate targeted drills to eliminate recurring misconceptions.
          </p>
        </div>

        {mistakes.length > 0 && (
          <button
            onClick={handlePracticeMistakes}
            disabled={practicing || filteredMistakes.length === 0}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-gradient-to-r from-red-600 to-indigo-600 hover:from-red-500 hover:to-indigo-500 text-white shadow-lg shadow-red-600/25 transition-all cursor-pointer disabled:opacity-50 self-start sm:self-auto"
          >
            {practicing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RotateCcw className="w-4 h-4" />}
            <span>Practice My Mistakes ({filteredMistakes.length})</span>
          </button>
        )}
      </div>

      {/* FILTER BAR (Section 16: Group / Filter by Subject, Topic, Difficulty) */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 glass-card rounded-xl">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-400">Subject:</span>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200 outline-none"
            >
              <option value="all">All Subjects</option>
              {availableSubjects.map((sub) => (
                <option key={sub} value={sub}>{sub}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-400">Difficulty:</span>
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value)}
              className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-200 outline-none"
            >
              <option value="all">All Difficulties</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>

        <span className="text-xs text-slate-500">
          Showing {filteredMistakes.length} of {mistakes.length} mistakes
        </span>
      </div>

      {/* MISTAKES CARDS */}
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-slate-800/40" />
          ))}
        </div>
      ) : filteredMistakes.length === 0 ? (
        <div className="glass-card p-12 text-center rounded-2xl">
          <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
          <h3 className="text-lg font-bold text-white">No Mistakes Found!</h3>
          <p className="text-sm text-slate-400 max-w-sm mx-auto mt-1">
            You currently have no recorded mistakes in this category. Take more quizzes to challenge yourself!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMistakes.map((m, idx) => (
            <div
              key={m.questionId}
              className="glass-card p-6 rounded-2xl border border-red-500/20 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-400">Question {idx + 1}</span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    {m.subjectName}
                  </span>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">
                    {m.topicName}
                  </span>
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 uppercase">
                    {m.difficulty}
                  </span>
                </div>

                {m.mistakeCount >= 2 && (
                  <span className="text-xs font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Missed {m.mistakeCount} times (Repeated Error)</span>
                  </span>
                )}
              </div>

              <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                {m.questionText}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-red-950/30 border border-red-500/30">
                  <span className="text-red-400 block text-[10px] font-bold uppercase mb-1">
                    Your Incorrect Answer
                  </span>
                  <span className="text-red-200 font-semibold">{m.lastSelectedAnswer}</span>
                </div>

                <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-500/30">
                  <span className="text-emerald-400 block text-[10px] font-bold uppercase mb-1">
                    Correct Answer
                  </span>
                  <span className="text-emerald-200 font-semibold">{m.correctAnswer}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                <strong className="text-indigo-400 block mb-1">Why this answer is correct:</strong>
                {m.explanation}
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
