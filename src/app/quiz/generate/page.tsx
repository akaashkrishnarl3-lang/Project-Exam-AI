"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Zap,
  Sparkles,
  BookOpen,
  Target,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileQuestion,
} from "lucide-react";

interface Subject {
  id: string;
  name: string;
  units: {
    id: string;
    name: string;
    topics: { id: string; name: string }[];
  }[];
}

function QuizGeneratorForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);

  // Form states
  const [selectedSubjectId, setSelectedSubjectId] = useState(searchParams.get("subjectId") || "");
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState(searchParams.get("topicId") || "");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [questionType, setQuestionType] = useState<"mcq" | "true_false">("mcq");
  const [count, setCount] = useState("5");

  // Loading state with meaningful progress messages (Section 25)
  const [generating, setGenerating] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [error, setError] = useState("");

  const progressMessages = [
    "Analyzing topic and curriculum context...",
    "Consulting uploaded study notes & materials...",
    "Generating personalized, syllabus-grounded questions...",
    "Verifying single-correct answers & educational explanations...",
    "Building your interactive quiz session...",
  ];

  const fetchSubjects = useCallback(async () => {
    try {
      const res = await fetch("/api/subjects");
      if (res.ok) {
        const data = await res.json();
        setSubjects(data.subjects);
        if (data.subjects.length > 0 && !selectedSubjectId) {
          setSelectedSubjectId(data.subjects[0].id);
        }
      }
    } catch (err) {
      console.error("Fetch subjects error:", err);
    } finally {
      setLoadingSubjects(false);
    }
  }, [selectedSubjectId]);

  useEffect(() => {
    fetchSubjects();
  }, [fetchSubjects]);

  const activeSubject = subjects.find((s) => s.id === selectedSubjectId);
  const activeUnit = activeSubject?.units.find((u) => u.id === selectedUnitId);

  const availableUnits = activeSubject?.units || [];
  const availableTopics = activeUnit
    ? activeUnit.topics
    : activeSubject
    ? activeSubject.units.flatMap((u) => u.topics)
    : [];

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId) {
      setError("Please select a subject.");
      return;
    }

    setGenerating(true);
    setError("");
    setProgressStep(0);

    const timer = setInterval(() => {
      setProgressStep((prev) => (prev < progressMessages.length - 1 ? prev + 1 : prev));
    }, 850);

    try {
      const res = await fetch("/api/quiz/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: selectedSubjectId,
          unitId: selectedUnitId || undefined,
          topicId: selectedTopicId || undefined,
          difficulty,
          questionType,
          count: parseInt(count) || 5,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Quiz generation failed");
      }

      // Forward directly to taking the quiz!
      router.push(`/quiz/${data.quizId}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error generating quiz");
      setGenerating(false);
    } finally {
      clearInterval(timer);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
          <span>AI Question Generator</span>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
            Adaptive
          </span>
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          Configure a targeted quiz session grounded in your syllabus and study material.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {generating ? (
        <div className="glass-card p-12 rounded-2xl text-center space-y-5 border border-indigo-500/30">
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mx-auto animate-bounce">
            <Zap className="w-7 h-7 fill-current" />
          </div>

          <div>
            <h3 className="text-xl font-bold text-white tracking-tight">
              Generating High-Yield Questions
            </h3>
            <p className="text-sm text-indigo-300 mt-2 font-medium">
              {progressMessages[progressStep]}
            </p>
          </div>

          <div className="w-64 bg-slate-800 rounded-full h-2 mx-auto overflow-hidden">
            <div
              className="bg-gradient-to-r from-indigo-500 to-purple-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${((progressStep + 1) / progressMessages.length) * 100}%` }}
            />
          </div>

          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            PrepAI verifies distractors and eliminates ambiguous questions using your curriculum schema.
          </p>
        </div>
      ) : (
        <form onSubmit={handleGenerate} className="glass-card p-6 md:p-8 rounded-2xl space-y-6">
          {/* Subject & Unit Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-indigo-400" />
                <span>Subject</span>
              </label>
              <select
                value={selectedSubjectId}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  setSelectedUnitId("");
                  setSelectedTopicId("");
                }}
                disabled={loadingSubjects}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-medium text-slate-100 focus:border-indigo-500 outline-none"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Unit (Optional Filter)
              </label>
              <select
                value={selectedUnitId}
                onChange={(e) => {
                  setSelectedUnitId(e.target.value);
                  setSelectedTopicId("");
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-medium text-slate-100 focus:border-indigo-500 outline-none"
              >
                <option value="">All Units in Subject</option>
                {availableUnits.map((u) => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Topic Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-purple-400" />
              <span>Target Topic</span>
            </label>
            <select
              value={selectedTopicId}
              onChange={(e) => setSelectedTopicId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-medium text-slate-100 focus:border-indigo-500 outline-none"
            >
              <option value="">Comprehensive / All Topics in Unit</option>
              {availableTopics.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
          </div>

          {/* Difficulty selector (Section 9) */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              Difficulty Tier
            </label>
            <div className="grid grid-cols-3 gap-3">
              {(["easy", "medium", "hard"] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setDifficulty(level)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold capitalize transition-all border cursor-pointer ${
                    difficulty === level
                      ? level === "easy"
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-sm"
                        : level === "medium"
                        ? "bg-indigo-500/20 text-indigo-300 border-indigo-500/50 shadow-sm"
                        : "bg-red-500/20 text-red-300 border-red-500/50 shadow-sm"
                      : "bg-slate-900/60 text-slate-400 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          {/* Question Type and Count */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Question Format</label>
              <select
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value as "mcq" | "true_false")}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none"
              >
                <option value="mcq">Multiple Choice (4 Options)</option>
                <option value="true_false">True / False Conceptual</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Number of Questions</label>
              <select
                value={count}
                onChange={(e) => setCount(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:border-indigo-500 outline-none"
              >
                <option value="5">5 Questions (Quick Check • ~5 mins)</option>
                <option value="10">10 Questions (Standard Quiz • ~10 mins)</option>
                <option value="15">15 Questions (Deep Drill • ~15 mins)</option>
                <option value="20">20 Questions (Full Assessment • ~20 mins)</option>
              </select>
            </div>
          </div>

          {/* Action CTA */}
          <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-400">
              Questions are created from your uploaded notes & syllabus.
            </span>

            <button
              type="submit"
              className="px-6 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-lg shadow-indigo-600/30 flex items-center gap-2 transition-all cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-white" />
              <span>Generate Quiz Now</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function QuizGeneratePage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="text-slate-400 text-center py-10">Loading Generator...</div>}>
        <QuizGeneratorForm />
      </Suspense>
    </DashboardLayout>
  );
}
