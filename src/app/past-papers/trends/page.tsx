"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";
import {
  ArrowRight,
  Award,
  BarChart3,
  History,
  Layers,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  PageHeader,
  ProgressBar,
  Select,
  Skeleton,
} from "@/components/ui/primitives";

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
  };
}

function TrendsContent() {
  const searchParams = useSearchParams();
  const querySubjectId = searchParams.get("subjectId");

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(querySubjectId || "");
  const [data, setData] = useState<TrendReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<
    "priority" | "frequency" | "repeated" | "similar" | "marks"
  >("priority");

  useEffect(() => {
    let cancelled = false;
    async function loadSubjects() {
      try {
        const res = await fetch("/api/subjects");
        if (res.ok) {
          const d = await res.json();
          const list: Subject[] = Array.isArray(d)
            ? d
            : Array.isArray(d?.subjects)
              ? d.subjects
              : [];
          if (!cancelled) {
            setSubjects(list);
            if (list.length > 0) {
              setSelectedSubjectId((prev) => prev || list[0].id);
            } else {
              setLoading(false);
            }
          }
        }
      } catch (err) {
        console.error("Failed to fetch subjects:", err);
        if (!cancelled) setLoading(false);
      }
    }
    loadSubjects();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedSubjectId) return;
    let cancelled = false;
    async function loadTrends() {
      try {
        const res = await fetch(`/api/past-papers/trends?subjectId=${selectedSubjectId}`);
        if (!cancelled && res.ok) {
          const json = await res.json();
          setData(json);
        }
      } catch (err) {
        console.error("Failed to fetch trends:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadTrends();
    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId]);

  const trends = data?.trends;
  const papersCount = data?.papersCount || 0;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Exam Trend Intelligence"
          description="Cross-exam analysis of repeated questions, topic frequencies, and evidence-based revision priorities."
          actions={
            <div className="flex items-center gap-2">
              <label htmlFor="trends-subject" className="text-xs font-medium text-ink-muted">
                Subject:
              </label>
              <Select
                id="trends-subject"
                value={selectedSubjectId}
                onChange={(e) => {
                  setLoading(true);
                  setSelectedSubjectId(e.target.value);
                }}
                className="w-auto py-1.5 text-xs"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
          }
        />

        <Alert variant="info" title="Evidence-Based Historical Analysis">
          Achievex evaluates recurring question frequency across your{" "}
          <strong>{papersCount} uploaded past papers</strong> to guide revision focus. Historical trends inform prioritization and do not guarantee future questions.
        </Alert>

        {data && (
          <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-brand-soft text-brand flex items-center justify-center font-semibold">
                {papersCount}
              </div>
              <div>
                <p className="text-sm font-semibold text-ink">
                  {papersCount} Examination Paper{papersCount === 1 ? "" : "s"} Analyzed
                </p>
                <p className="text-xs text-ink-muted">
                  {data.uploadedPapers
                    .map((p) => p.year)
                    .filter(Boolean)
                    .join(", ") || "No papers uploaded yet"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                href="/past-papers"
                className="px-3.5 py-2 rounded-xl text-xs font-medium bg-surface-secondary hover:bg-line text-ink border border-line transition-colors"
              >
                Upload Paper
              </Link>
              <Link
                href={`/past-papers/practice?subjectId=${selectedSubjectId}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-brand hover:bg-brand-hover text-white transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Practice Patterns</span>
              </Link>
            </div>
          </Card>
        )}

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Exam trend report sections"
          className="flex items-center gap-2 border-b border-line overflow-x-auto pb-px"
        >
          {[
            { id: "priority", label: "Personalized Priority", icon: Award },
            { id: "frequency", label: "Topic Frequencies", icon: BarChart3 },
            { id: "repeated", label: "Repeated Questions", icon: History },
            { id: "similar", label: "Question Patterns", icon: Sparkles },
            { id: "marks", label: "Marks & Section Weightage", icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`inline-flex items-center gap-2 px-4 py-2.5 border-b-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${active
                    ? "border-brand text-brand"
                    : "border-transparent text-ink-muted hover:text-ink"
                  }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
        ) : !trends || papersCount === 0 ? (
          <EmptyState
            icon={History}
            title="No Question Papers for This Subject"
            description="Upload past examination papers to inspect recurring topics, marks weightage, and personalized priorities."
            action={
              <Link
                href="/past-papers"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium bg-brand hover:bg-brand-hover text-white"
              >
                Upload Past Paper
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {activeTab === "priority" && (
              <div className="space-y-3">
                {trends.frequentlyTestedTopics.map((item, idx) => (
                  <Card key={idx} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h3 className="text-base font-semibold text-ink">{item.topicName}</h3>
                        <Badge
                          variant={
                            item.personalizedPriority === "High"
                              ? "error"
                              : item.personalizedPriority === "Medium"
                                ? "warning"
                                : "success"
                          }
                        >
                          {item.personalizedPriority} Priority
                        </Badge>
                        <span className="text-xs text-ink-muted">
                          Frequency: <strong className="text-ink">{item.historicalFrequency}</strong> ({item.papersAppeared})
                        </span>
                      </div>

                      <Link
                        href={`/past-papers/practice?subjectId=${selectedSubjectId}&topicName=${encodeURIComponent(
                          item.topicName
                        )}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium bg-surface-secondary hover:bg-line text-ink border border-line self-start sm:self-center"
                      >
                        <Zap className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                        <span>Practice Patterns</span>
                      </Link>
                    </div>

                    <div className="p-3.5 rounded-xl bg-surface-secondary border border-line space-y-1 text-xs">
                      <div className="flex items-center justify-between text-ink-muted">
                        <span className="font-medium">Supporting Evidence</span>
                        <span>
                          Your Accuracy: <strong className="text-ink">{item.studentAccuracy}%</strong>
                        </span>
                      </div>
                      <p className="text-ink leading-relaxed">{item.evidence}</p>
                    </div>

                    <p className="text-xs text-ink-muted">
                      <strong className="text-ink">Recommendation:</strong> {item.recommendation}
                    </p>
                  </Card>
                ))}
              </div>
            )}

            {activeTab === "frequency" && (
              <Card className="p-6 space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-secondary text-ink-muted uppercase text-[11px] tracking-wider border-b border-line">
                      <tr>
                        <th className="py-3 px-4 font-semibold">Topic</th>
                        <th className="py-3 px-4 font-semibold">Papers</th>
                        <th className="py-3 px-4 font-semibold">Frequency</th>
                        <th className="py-3 px-4 font-semibold">Accuracy</th>
                        <th className="py-3 px-4 font-semibold">Priority</th>
                        <th className="py-3 px-4 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {trends.frequentlyTestedTopics.map((row, idx) => (
                        <tr key={idx} className="hover:bg-surface-secondary/50">
                          <td className="py-3.5 px-4 font-semibold text-ink">{row.topicName}</td>
                          <td className="py-3.5 px-4 font-mono text-brand">{row.papersAppeared}</td>
                          <td className="py-3.5 px-4">
                            <Badge
                              variant={
                                row.historicalFrequency === "High"
                                  ? "error"
                                  : row.historicalFrequency === "Medium"
                                    ? "warning"
                                    : "neutral"
                              }
                            >
                              {row.historicalFrequency}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 font-medium text-ink">{row.studentAccuracy}%</td>
                          <td className="py-3.5 px-4">
                            <Badge
                              variant={
                                row.personalizedPriority === "High"
                                  ? "error"
                                  : row.personalizedPriority === "Medium"
                                    ? "warning"
                                    : "success"
                              }
                            >
                              {row.personalizedPriority}
                            </Badge>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <Link
                              href={`/past-papers/practice?subjectId=${selectedSubjectId}&topicName=${encodeURIComponent(
                                row.topicName
                              )}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                            >
                              <span>Practice</span>
                              <ArrowRight className="w-3 h-3" aria-hidden="true" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {activeTab === "repeated" && (
              <div className="space-y-3">
                {trends.repeatedQuestions.length === 0 ? (
                  <Card className="p-8 text-center text-sm text-ink-muted">
                    No verbatim repeated questions detected yet across uploaded papers.
                  </Card>
                ) : (
                  trends.repeatedQuestions.map((q, idx) => (
                    <Card key={idx} className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-4">
                        <p className="text-sm font-semibold text-ink leading-snug">
                          &ldquo;{q.questionText}&rdquo;
                        </p>
                        <Badge variant="error">Appeared {q.frequency}x</Badge>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-ink-muted">Exam Cycles:</span>
                        {q.yearsAppeared.map((yr, i) => (
                          <Badge key={i} variant="accent">
                            {yr}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-xs text-ink-muted pt-2 border-t border-line leading-relaxed">
                        <strong className="text-ink">Evidence:</strong> {q.evidence}
                      </p>
                    </Card>
                  ))
                )}
              </div>
            )}

            {activeTab === "similar" && (
              <div className="space-y-3">
                {trends.similarQuestionPatterns.map((pat, idx) => (
                  <Card key={idx} className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="text-sm font-semibold text-ink">{pat.concept}</h3>
                      <Badge variant="accent">{pat.frequency} Variations</Badge>
                    </div>
                    <div className="space-y-2">
                      {pat.variations.map((v, i) => (
                        <div
                          key={i}
                          className="p-3 rounded-xl bg-surface-secondary border border-line flex items-start gap-3 text-xs"
                        >
                          <Badge variant="neutral">{v.year}</Badge>
                          <span className="text-ink leading-relaxed">&ldquo;{v.questionText}&rdquo;</span>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-ink-muted pt-2 border-t border-line leading-relaxed">
                      <strong className="text-ink">Evidence:</strong> {pat.evidence}
                    </p>
                  </Card>
                ))}
              </div>
            )}

            {activeTab === "marks" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="p-6 space-y-4">
                  <h3 className="text-base font-semibold text-ink">Marks Distribution</h3>
                  <div className="divide-y divide-line">
                    {trends.marksAnalysis.map((m, idx) => (
                      <div key={idx} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <span className="text-sm font-medium text-ink">{m.topicName}</span>
                          <span className="block text-xs text-ink-muted">
                            Avg. {m.avgMarksPerPaper} marks / paper
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="neutral">{m.fiveMarkCount} &times; short</Badge>
                          <Badge variant="accent">{m.tenMarkCount} &times; long</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-6 space-y-4">
                  <h3 className="text-base font-semibold text-ink">Section Representation</h3>
                  <div className="space-y-4">
                    {trends.unitDistribution.map((u, idx) => (
                      <div key={idx} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-ink">{u.unitName}</span>
                          <span className="font-semibold text-brand">
                            {u.percentage}% ({u.totalQuestions} Qs)
                          </span>
                        </div>
                        <ProgressBar value={u.percentage} tone="brand" label={u.unitName} />
                      </div>
                    ))}
                  </div>
                </Card>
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
    <Suspense fallback={<div className="p-8 text-sm text-ink-muted">Loading trends...</div>}>
      <TrendsContent />
    </Suspense>
  );
}
