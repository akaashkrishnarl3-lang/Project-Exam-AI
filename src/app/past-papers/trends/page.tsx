"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";
import {
  TrendingUp,
  History,
  Layers,
  Sparkles,
  ArrowRight,
  AlertTriangle,
  Award,
  CheckCircle2,
  Calendar,
  FileQuestion,
  HelpCircle,
  BarChart3,
  Flame,
  Zap,
} from "lucide-react";

interface Subject {
  id: string;
  name: string;
}

interface TrendReport {
  subject: { id: string; name: string };
  papersCount: number;
  uploadedPapers: { id: string; title: string; year: string; questionsCount: number }[];
  trends: {
    repeatedQuestions: {
      questionText: string;
      yearsAppeared: string[];
      frequency: number;
      evidence: string;
    }[];
    similarQuestionPatterns: {
      concept: string;
      variations: { year: string; questionText: string }[];
      frequency: number;
      evidence: string;
    }[];
    frequentlyTestedTopics: {
      topicName: string;
      papersAppeared: string;
      historicalFrequency: "High" | "Medium" | "Low";
      studentAccuracy: number;
      personalizedPriority: "High" | "Medium" | "Low";
      weightageLevel: string;
      evidence: string;
      recommendation: string;
    }[];
    marksAnalysis: {
      topicName: string;
      fiveMarkCount: number;
      tenMarkCount: number;
      avgMarksPerPaper: number;
    }[];
    unitDistribution: {
      unitName: string;
      percentage: number;
      totalQuestions: number;
    }[];
    yearByYearTrends: {
      year: string;
      topics: { topicName: string; count: number }[];
    }[];
  };
}

function TrendsContent() {
  const searchParams = useSearchParams();
  const querySubjectId = searchParams.get("subjectId");

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(querySubjectId || "");
  const [data, setData] = useState<TrendReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"priority" | "repeated" | "similar" | "frequency" | "marks">("priority");

  // Fetch subjects
  useEffect(() => {
    async function loadSubjects() {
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
          if (list.length > 0 && !selectedSubjectId) {
            setSelectedSubjectId(list[0].id);
          }
        }
      } catch (err) {
        console.error("Failed to fetch subjects:", err);
      }
    }
    loadSubjects();
  }, [selectedSubjectId]);

  // Fetch trend report for selected subject
  const fetchTrends = useCallback(async () => {
    if (!selectedSubjectId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/past-papers/trends?subjectId=${selectedSubjectId}`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (err) {
      console.error("Failed to fetch trends:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedSubjectId]);

  useEffect(() => {
    fetchTrends();
  }, [fetchTrends]);

  const trends = data?.trends;
  const papersCount = data?.papersCount || 0;

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header with Subject Switcher */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 text-sky-400 text-xs font-bold border border-sky-500/20 mb-2">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>HISTORICAL QUESTION ANALYSIS &amp; TRENDS</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Exam Trend Intelligence
            </h1>
            <p className="text-slate-400 text-sm mt-1 max-w-2xl">
              Cross-exam pattern analysis revealing repeated questions, conceptual clusters, historical topic frequencies, and evidence-based revision priorities.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-slate-400">Subject:</label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="bg-slate-900 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-sky-500 font-medium"
            >
              {(Array.isArray(subjects) ? subjects : []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* CRITICAL DISCLAIMER BANNER (Prompt Section 11 & Section 34: Strictly adhere to rule) */}
        <div className="p-4 rounded-xl bg-sky-950/30 border border-sky-500/30 text-sky-200 text-xs flex items-start gap-3">
          <HelpCircle className="w-4 h-4 text-sky-400 flex-shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-sky-300">Evidence-Based Historical Analysis Policy:</span>
            <p className="text-slate-300 leading-relaxed">
              PrepAI evaluates recurring question patterns and frequency across your <strong>{papersCount} uploaded past papers</strong> to guide revision focus. Past exam trends provide evidence for prioritization, but do <strong>not</strong> predict or guarantee future exam questions.
            </p>
          </div>
        </div>

        {/* Papers Scope Bar */}
        {data && (
          <div className="glass-card p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-400 flex items-center justify-center font-bold">
                {papersCount}
              </div>
              <div>
                <span className="text-sm font-bold text-white">
                  {papersCount} Examination Papers Analyzed
                </span>
                <p className="text-xs text-slate-400">
                  {data.uploadedPapers.map((p) => p.year).filter(Boolean).join(", ") || "Multiple Exam Cycles"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/past-papers"
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
              >
                + Upload Another Paper
              </Link>
              <Link
                href={`/past-papers/practice?subjectId=${selectedSubjectId}`}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white shadow-md shadow-sky-500/20 flex items-center gap-1.5 transition-all"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Practice Past-Paper Patterns</span>
              </Link>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-slate-800/80 overflow-x-auto pb-px">
          {[
            { id: "priority", label: "Personalized Priority", icon: Award },
            { id: "frequency", label: "Topic Frequencies", icon: BarChart3 },
            { id: "repeated", label: "Repeated Questions", icon: History },
            { id: "similar", label: "Similar Question Patterns", icon: Sparkles },
            { id: "marks", label: "Marks & Unit Weightage", icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-3 border-b-2 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? "border-sky-500 text-sky-400 bg-sky-500/5"
                    : "border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content based on Active Tab */}
        {loading ? (
          <div className="py-16 text-center text-slate-400 text-sm">
            <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            Analyzing historical exam trends and clustering question patterns...
          </div>
        ) : !trends || papersCount === 0 ? (
          <div className="glass-card p-12 text-center text-slate-400 space-y-4 rounded-2xl">
            <History className="w-12 h-12 text-slate-600 mx-auto" />
            <h3 className="text-base font-bold text-white">No Question Papers for this Subject</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              To view historical question analysis, upload past exam papers for {(Array.isArray(subjects) ? subjects : []).find((s) => s.id === selectedSubjectId)?.name || "this subject"}.
            </p>
            <Link
              href="/past-papers"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white"
            >
              Upload Past Exam Paper
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* TAB 1: PERSONALIZED HISTORICAL PRIORITY (Section 11 & 12) */}
            {activeTab === "priority" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Exam Trend &amp; Priority Analysis
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Combines Historical Exam Frequency + Student Weakness + Exam Urgency
                    </p>
                  </div>
                  <span className="text-[11px] text-sky-400 bg-sky-500/10 px-3 py-1 rounded-full font-semibold border border-sky-500/20">
                    Adaptive Personalization Formula
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {trends.frequentlyTestedTopics.map((item, idx) => (
                    <div
                      key={idx}
                      className="p-5 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-sky-500/30 transition-all space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 flex-wrap">
                          <h4 className="text-base font-bold text-white">
                            {item.topicName}
                          </h4>
                          <span
                            className={`text-xs font-bold uppercase px-2.5 py-0.5 rounded-full border ${
                              item.personalizedPriority === "High"
                                ? "bg-red-500/10 text-red-300 border-red-500/30"
                                : item.personalizedPriority === "Medium"
                                ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                                : "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                            }`}
                          >
                            {item.personalizedPriority} Personalized Priority
                          </span>
                          <span className="text-xs text-slate-400 font-medium">
                            Historical Frequency: <strong className="text-sky-400">{item.historicalFrequency}</strong> ({item.papersAppeared})
                          </span>
                        </div>

                        <Link
                          href={`/past-papers/practice?subjectId=${selectedSubjectId}&topicName=${encodeURIComponent(item.topicName)}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30 transition-all self-start sm:self-auto cursor-pointer"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>Practice Past Patterns</span>
                        </Link>
                      </div>

                      {/* Evidence & Accuracy */}
                      <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2">
                        <div className="flex items-center justify-between text-xs text-slate-300">
                          <span className="font-semibold text-slate-400">Supporting Evidence:</span>
                          <span>
                            Your Current Accuracy:{" "}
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
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {item.evidence}
                        </p>
                      </div>

                      {/* Recommendation */}
                      <div className="flex items-center gap-2 text-xs text-slate-300">
                        <span className="font-bold text-sky-400">Recommendation:</span>
                        <span>{item.recommendation}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 2: FREQUENTLY TESTED TOPICS TABLE (Section 10) */}
            {activeTab === "frequency" && (
              <div className="glass-card p-6 rounded-2xl border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-white">Frequently Tested Topics</h3>
                  <span className="text-xs text-slate-400">
                    Frequency across {papersCount} uploaded examination papers
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                        <th className="py-3 px-4">Topic</th>
                        <th className="py-3 px-4">Papers Appeared</th>
                        <th className="py-3 px-4">Historical Frequency</th>
                        <th className="py-3 px-4">Your Accuracy</th>
                        <th className="py-3 px-4">Personalized Priority</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-200">
                      {trends.frequentlyTestedTopics.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-900/50 transition-colors">
                          <td className="py-3.5 px-4 font-bold text-white">
                            {row.topicName}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-sky-400 font-semibold">
                            {row.papersAppeared}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                                row.historicalFrequency === "High"
                                  ? "bg-red-500/10 text-red-300 border-red-500/30"
                                  : row.historicalFrequency === "Medium"
                                  ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                                  : "bg-slate-800 text-slate-400 border-slate-700"
                              }`}
                            >
                              {row.historicalFrequency}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-semibold">
                            <span
                              className={
                                row.studentAccuracy < 50
                                  ? "text-red-400"
                                  : row.studentAccuracy < 70
                                  ? "text-amber-400"
                                  : "text-emerald-400"
                              }
                            >
                              {row.studentAccuracy}%
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                                row.personalizedPriority === "High"
                                  ? "bg-red-500/10 text-red-300 border-red-500/30"
                                  : row.personalizedPriority === "Medium"
                                  ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                                  : "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                              }`}
                            >
                              {row.personalizedPriority}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <Link
                              href={`/past-papers/practice?subjectId=${selectedSubjectId}&topicName=${encodeURIComponent(row.topicName)}`}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-semibold bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30 transition-all"
                            >
                              <span>Practice</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: REPEATED QUESTIONS (Section 10) */}
            {activeTab === "repeated" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-white">Repeated Examination Questions</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Questions that appeared verbatim or near-verbatim across multiple exam cycles
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {trends.repeatedQuestions.length} repeated question patterns found
                  </span>
                </div>

                {trends.repeatedQuestions.length === 0 ? (
                  <div className="glass-card p-8 text-center text-slate-400 text-xs rounded-2xl">
                    No verbatim repeated questions detected yet. Upload more examination years to discover verbatim repeats.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4">
                    {trends.repeatedQuestions.map((q, idx) => (
                      <div
                        key={idx}
                        className="glass-card p-5 rounded-2xl border-slate-800 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <p className="text-sm font-bold text-white leading-snug">
                            &ldquo;{q.questionText}&rdquo;
                          </p>
                          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-red-500/10 text-red-300 border border-red-500/30 flex-shrink-0">
                            Appeared {q.frequency} times
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-slate-400">Exam Cycles:</span>
                          {q.yearsAppeared.map((yr, i) => (
                            <span
                              key={i}
                              className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-500/20"
                            >
                              {yr}
                            </span>
                          ))}
                        </div>

                        <p className="text-xs text-slate-300 pt-2 border-t border-slate-800/60 leading-relaxed">
                          <strong>Historical Evidence:</strong> {q.evidence}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: SIMILAR QUESTION PATTERNS (Section 10) */}
            {activeTab === "similar" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-white">Similar Question Patterns</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Conceptually equivalent questions with variations in wording across examination years
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {trends.similarQuestionPatterns.length} concept patterns identified
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  {trends.similarQuestionPatterns.map((pat, idx) => (
                    <div
                      key={idx}
                      className="glass-card p-5 rounded-2xl border-slate-800 space-y-4"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <h4 className="text-sm font-bold text-sky-300">
                          {pat.concept}
                        </h4>
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                          {pat.frequency} Paper Variations
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {pat.variations.map((v, i) => (
                          <div
                            key={i}
                            className="p-3 rounded-xl bg-slate-900/60 border border-slate-800/80 flex items-start gap-3 text-xs"
                          >
                            <span className="font-mono font-bold text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded border border-sky-500/20 flex-shrink-0 mt-0.5">
                              {v.year}
                            </span>
                            <span className="text-slate-200 italic leading-relaxed">
                              &ldquo;{v.questionText}&rdquo;
                            </span>
                          </div>
                        ))}
                      </div>

                      <p className="text-xs text-slate-400 pt-2 border-t border-slate-800/60 leading-relaxed">
                        <strong>Pattern Evidence:</strong> {pat.evidence}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 5: MARKS & UNIT WEIGHTAGE (Section 10) */}
            {activeTab === "marks" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Marks Breakdown */}
                <div className="glass-card p-6 rounded-2xl border-slate-800 space-y-4">
                  <h3 className="text-base font-bold text-white">Historical Marks Distribution</h3>
                  <p className="text-xs text-slate-400">
                    Distribution of 5-mark short vs 10-mark long answer questions
                  </p>

                  <div className="divide-y divide-slate-800/60">
                    {trends.marksAnalysis.map((m, idx) => (
                      <div key={idx} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <span className="text-sm font-bold text-white">{m.topicName}</span>
                          <span className="block text-xs text-slate-400">
                            Avg. {m.avgMarksPerPaper} marks per exam
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs px-2.5 py-1 rounded bg-slate-800 text-slate-300 font-semibold border border-slate-700">
                            {m.fiveMarkCount} &times; 5-mark
                          </span>
                          <span className="text-xs px-2.5 py-1 rounded bg-indigo-500/10 text-indigo-300 font-semibold border border-indigo-500/30">
                            {m.tenMarkCount} &times; 10-mark
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Unit Representation */}
                <div className="glass-card p-6 rounded-2xl border-slate-800 space-y-4">
                  <h3 className="text-base font-bold text-white">Unit Representation in Exams</h3>
                  <p className="text-xs text-slate-400">
                    Percentage of historical questions originating from each syllabus unit
                  </p>

                  <div className="space-y-4 mt-2">
                    {trends.unitDistribution.map((u, idx) => (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-200">{u.unitName}</span>
                          <span className="font-bold text-sky-400">{u.percentage}% ({u.totalQuestions} Qs)</span>
                        </div>
                        <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-sky-500 to-indigo-500 h-2 rounded-full"
                            style={{ width: `${u.percentage}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function PastPaperTrendsPage() {
  return (
    <Suspense fallback={null}>
      <TrendsContent />
    </Suspense>
  );
}
