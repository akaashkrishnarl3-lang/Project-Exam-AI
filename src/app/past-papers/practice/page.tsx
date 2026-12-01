"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Sparkles,
  History,
  Zap,
  ArrowRight,
  TrendingUp,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  FileQuestion,
  BookOpen,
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

function PracticeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramSubjectId = searchParams.get("subjectId");
  const paramTopicId = searchParams.get("topicId");
  const paramTopicName = searchParams.get("topicName");

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(paramSubjectId || "");
  const [selectedTopicId, setSelectedTopicId] = useState<string>(paramTopicId || "");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [questionType, setQuestionType] = useState<"mcq" | "true_false" | "short_answer">("mcq");
  const [historicalWeight, setHistoricalWeight] = useState<"all" | "high_frequency">("high_frequency");

  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch subjects and topics
  useEffect(() => {
    async function loadData() {
      try {
        const res = await fetch("/api/subjects");
        if (res.ok) {
          const data = await res.json();
          const list: Subject[] = Array.isArray(data)
            ? data
            : Array.isArray(data?.subjects)
              ? data.subjects
              : [];
          setSubjects(list);

          const initialSubj = paramSubjectId
            ? list.find((s) => s.id === paramSubjectId) || list[0]
            : list[0];

          if (initialSubj) {
            setSelectedSubjectId(initialSubj.id);
            const allTopics = initialSubj.units?.flatMap((u) => u.topics) || [];
            if (paramTopicId) {
              setSelectedTopicId(paramTopicId);
            } else if (paramTopicName) {
              const matched = allTopics.find(
                (t) => t.name.toLowerCase() === paramTopicName.toLowerCase()
              );
              setSelectedTopicId(matched ? matched.id : allTopics[0]?.id || "");
            } else if (allTopics.length > 0) {
              setSelectedTopicId(allTopics[0].id);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load subjects:", err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [paramSubjectId, paramTopicId, paramTopicName]);

  const currentSubject = Array.isArray(subjects) ? subjects.find((s) => s.id === selectedSubjectId) : undefined;
  const currentTopics = currentSubject?.units?.flatMap((u) => u.topics) || [];

  // Update selected topic if subject changes
  const handleSubjectChange = (subjectId: string) => {
    setSelectedSubjectId(subjectId);
    const sub = Array.isArray(subjects) ? subjects.find((s) => s.id === subjectId) : undefined;
    const topics = sub?.units?.flatMap((u) => u.topics) || [];
    if (topics.length > 0) {
      setSelectedTopicId(topics[0].id);
    } else {
      setSelectedTopicId("");
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId || !selectedTopicId) {
      setError("Please select a subject and topic to practice.");
      return;
    }

    setGenerating(true);
    setError(null);

    try {
      const res = await fetch("/api/past-papers/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: selectedSubjectId,
          topicId: selectedTopicId,
          difficulty,
          count: questionCount,
          questionType,
          historicalWeight,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to generate pattern practice");
      }

      // Redirect immediately to the newly generated quiz interface
      router.push(`/quiz/${json.quizId}`);
    } catch (err: any) {
      console.error("Pattern generator error:", err);
      setError(err.message || "Failed to generate historical pattern practice.");
      setGenerating(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="pb-6 border-b border-slate-800/80">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 text-sky-400 text-xs font-bold border border-sky-500/20 mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>ORIGINAL HISTORICAL PATTERN GENERATOR</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Practice Past-Paper Patterns
          </h1>
          <p className="text-slate-400 text-sm mt-1 max-w-2xl leading-relaxed">
            Generate <strong>original practice questions</strong> targeting recurring concepts, high-mark topics, and question patterns identified in historical exam papers. Questions are freshly synthesized by AI without copying past questions verbatim.
          </p>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm flex items-center gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Main Generator Form (2 cols) */}
          <div className="md:col-span-2 glass-card p-6 sm:p-8 rounded-2xl border-slate-800 space-y-6">
            <form onSubmit={handleGenerate} className="space-y-5">
              {/* Subject Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Subject <span className="text-red-400">*</span>
                </label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => handleSubjectChange(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500 font-medium"
                >
                  {(Array.isArray(subjects) ? subjects : []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Topic Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Target Historical Concept / Topic <span className="text-red-400">*</span>
                </label>
                <select
                  value={selectedTopicId}
                  onChange={(e) => setSelectedTopicId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500 font-medium"
                >
                  {currentTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Parameters Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Difficulty */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Target Difficulty
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                  >
                    <option value="easy">Easy (Foundational)</option>
                    <option value="medium">Medium (University Standard)</option>
                    <option value="hard">Hard (Advanced Problem Solving)</option>
                  </select>
                </div>

                {/* Number of Questions */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Number of Questions
                  </label>
                  <select
                    value={questionCount}
                    onChange={(e) => setQuestionCount(parseInt(e.target.value))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                  >
                    <option value={3}>3 Questions (Quick Drill)</option>
                    <option value={5}>5 Questions (Standard Practice)</option>
                    <option value={10}>10 Questions (Intensive Session)</option>
                  </select>
                </div>

                {/* Question Type */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Question Format
                  </label>
                  <select
                    value={questionType}
                    onChange={(e) => setQuestionType(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                  >
                    <option value="mcq">Multiple Choice (Single Correct)</option>
                    <option value="true_false">True / False</option>
                  </select>
                </div>

                {/* Historical Priority Weight */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Historical Grounding
                  </label>
                  <select
                    value={historicalWeight}
                    onChange={(e) => setHistoricalWeight(e.target.value as any)}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                  >
                    <option value="high_frequency">High-Frequency Exam Concepts</option>
                    <option value="all">Broad Topic Coverage</option>
                  </select>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-4 border-t border-slate-800">
                <button
                  type="submit"
                  disabled={generating || loading}
                  className="w-full py-3.5 rounded-xl font-bold text-sm bg-gradient-to-r from-sky-500 via-indigo-600 to-purple-600 hover:from-sky-400 hover:to-indigo-500 text-white shadow-xl shadow-sky-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                >
                  {generating ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Synthesizing Pattern-Grounded Questions...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Practice Past-Paper Patterns Now</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Right Column: Explanatory & Feature Highlights */}
          <div className="space-y-6">
            <div className="glass-card p-6 rounded-2xl border-slate-800 space-y-4">
              <div className="flex items-center gap-2 text-sky-400">
                <Zap className="w-4 h-4" />
                <h3 className="font-bold text-sm text-white">Why Pattern Practice?</h3>
              </div>

              <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <span className="font-bold text-sky-300 block mb-1">
                    Authentic Exam Concept Depth
                  </span>
                  Matches the rigor, question formulations, and core axioms emphasized in your university question papers.
                </div>

                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <span className="font-bold text-sky-300 block mb-1">
                    Originality &amp; No Verbatim Leaks
                  </span>
                  Synthesizes fresh problems each session, testing whether you understand the underlying concept rather than memorizing old answers.
                </div>

                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <span className="font-bold text-sky-300 block mb-1">
                    Adaptive Feedback Loop
                  </span>
                  Your score dynamically recalibrates your personalized revision priorities and today&apos;s adaptive study plan.
                </div>
              </div>

              <div className="pt-2">
                <Link
                  href="/past-papers/trends"
                  className="w-full py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Inspect Historical Trends First</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default function HistoricalPatternPracticePage() {
  return (
    <Suspense fallback={null}>
      <PracticeContent />
    </Suspense>
  );
}
