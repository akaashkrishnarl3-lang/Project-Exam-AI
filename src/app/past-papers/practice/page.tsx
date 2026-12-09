"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import { ArrowRight, Sparkles, TrendingUp, Zap } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  PageHeader,
  Select,
} from "@/components/ui/primitives";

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
  const [historicalWeight, setHistoricalWeight] = useState<"all" | "high_frequency">(
    "high_frequency"
  );

  const [generating, setGenerating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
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
          if (!cancelled) {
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
        }
      } catch (err) {
        console.error("Failed to load subjects:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadData();
    return () => {
      cancelled = true;
    };
  }, [paramSubjectId, paramTopicId, paramTopicName]);

  const currentSubject = Array.isArray(subjects)
    ? subjects.find((s) => s.id === selectedSubjectId)
    : undefined;
  const currentTopics = currentSubject?.units?.flatMap((u) => u.topics) || [];

  const handleSubjectChange = (subjectId: string) => {
    setSelectedSubjectId(subjectId);
    const sub = Array.isArray(subjects) ? subjects.find((s) => s.id === subjectId) : undefined;
    const topics = sub?.units?.flatMap((u) => u.topics) || [];
    setSelectedTopicId(topics[0]?.id || "");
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

      router.push(`/quiz/${json.quizId}`);
    } catch (err: unknown) {
      console.error("Pattern generator error:", err);
      setError(
        err instanceof Error ? err.message : "Failed to generate historical pattern practice."
      );
      setGenerating(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-6">
        <PageHeader
          title="Practice Past-Paper Patterns"
          description="Generate original practice questions modeled on recurring concepts and question styles from your uploaded past papers."
          badge={<Badge variant="accent">Pattern Generator</Badge>}
        />

        {error && <Alert variant="error">{error}</Alert>}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="md:col-span-2 p-6 sm:p-7">
            <form onSubmit={handleGenerate} className="space-y-5">
              <div>
                <label htmlFor="pp-pr-sub" className="block text-xs font-medium text-ink mb-1.5">
                  Subject
                </label>
                <Select
                  id="pp-pr-sub"
                  value={selectedSubjectId}
                  onChange={(e) => handleSubjectChange(e.target.value)}
                  className="text-xs py-2.5"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label htmlFor="pp-pr-topic" className="block text-xs font-medium text-ink mb-1.5">
                  Target Topic
                </label>
                <Select
                  id="pp-pr-topic"
                  value={selectedTopicId}
                  onChange={(e) => setSelectedTopicId(e.target.value)}
                  className="text-xs py-2.5"
                >
                  {currentTopics.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="pp-pr-diff" className="block text-xs font-medium text-ink mb-1.5">
                    Target Difficulty
                  </label>
                  <Select
                    id="pp-pr-diff"
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as "easy" | "medium" | "hard")
                    }
                    className="text-xs py-2"
                  >
                    <option value="easy">Easy (Foundational)</option>
                    <option value="medium">Medium (Exam Standard)</option>
                    <option value="hard">Hard (Advanced)</option>
                  </Select>
                </div>

                <div>
                  <label htmlFor="pp-pr-count" className="block text-xs font-medium text-ink mb-1.5">
                    Number of Questions
                  </label>
                  <Select
                    id="pp-pr-count"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(parseInt(e.target.value))}
                    className="text-xs py-2"
                  >
                    <option value={3}>3 Questions (Quick Drill)</option>
                    <option value={5}>5 Questions (Standard)</option>
                    <option value={10}>10 Questions (Intensive)</option>
                  </Select>
                </div>

                <div>
                  <label htmlFor="pp-pr-type" className="block text-xs font-medium text-ink mb-1.5">
                    Question Format
                  </label>
                  <Select
                    id="pp-pr-type"
                    value={questionType}
                    onChange={(e) =>
                      setQuestionType(e.target.value as "mcq" | "true_false" | "short_answer")
                    }
                    className="text-xs py-2"
                  >
                    <option value="mcq">Multiple Choice</option>
                    <option value="true_false">True / False</option>
                  </Select>
                </div>

                <div>
                  <label htmlFor="pp-pr-weight" className="block text-xs font-medium text-ink mb-1.5">
                    Historical Weighting
                  </label>
                  <Select
                    id="pp-pr-weight"
                    value={historicalWeight}
                    onChange={(e) =>
                      setHistoricalWeight(e.target.value as "all" | "high_frequency")
                    }
                    className="text-xs py-2"
                  >
                    <option value="high_frequency">High-Frequency Exam Concepts</option>
                    <option value="all">Broad Topic Coverage</option>
                  </Select>
                </div>
              </div>

              <div className="pt-4 border-t border-line">
                <Button
                  type="submit"
                  disabled={generating || loading}
                  size="lg"
                  className="w-full"
                >
                  {generating ? (
                    <span>Synthesizing Pattern Practice...</span>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span>Start Pattern Practice</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-6 space-y-4 h-fit">
            <div className="flex items-center gap-2 text-brand">
              <Zap className="w-4 h-4" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-ink">Why Pattern Practice</h2>
            </div>

            <div className="space-y-3 text-xs text-ink-muted leading-relaxed">
              <div className="p-3 rounded-xl bg-surface-secondary border border-line">
                <span className="font-semibold text-ink block mb-0.5">Exam-Calibrated Rigor</span>
                Matches the concepts and framing emphasized across past question papers.
              </div>

              <div className="p-3 rounded-xl bg-surface-secondary border border-line">
                <span className="font-semibold text-ink block mb-0.5">Freshly Generated</span>
                Synthesizes new questions rather than repeating memorized wording.
              </div>

              <div className="p-3 rounded-xl bg-surface-secondary border border-line">
                <span className="font-semibold text-ink block mb-0.5">Adaptive Feedback</span>
                Updates topic accuracy and adjusts your active study plan automatically.
              </div>
            </div>

            <Link
              href="/past-papers/trends"
              className="w-full py-2 rounded-xl text-xs font-medium bg-surface-secondary hover:bg-line text-ink border border-line flex items-center justify-center gap-1.5 transition-colors"
            >
              <TrendingUp className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span>Inspect Historical Trends</span>
            </Link>
          </Card>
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
