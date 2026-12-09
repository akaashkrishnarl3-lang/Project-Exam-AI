"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";
import { BookOpen, Sparkles, Target, Zap } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  PageHeader,
  ProgressBar,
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

function QuizGeneratorForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);

  const [selectedSubjectId, setSelectedSubjectId] = useState(searchParams.get("subjectId") || "");
  const [selectedUnitId, setSelectedUnitId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState(searchParams.get("topicId") || "");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [questionType, setQuestionType] = useState<"mcq" | "true_false">("mcq");
  const [count, setCount] = useState("5");

  const [generating, setGenerating] = useState(false);
  const [progressStep, setProgressStep] = useState(0);
  const [error, setError] = useState("");

  const progressMessages = [
    "Analyzing topic and curriculum context...",
    "Consulting uploaded study notes & materials...",
    "Generating syllabus-grounded questions...",
    "Verifying answer choices & explanations...",
    "Preparing your assessment session...",
  ];

  useEffect(() => {
    let cancelled = false;
    async function loadSubjects() {
      try {
        const res = await fetch("/api/subjects");
        if (res.ok) {
          const data = await res.json();
          if (!cancelled) {
            setSubjects(data.subjects || []);
            if (data.subjects?.length > 0 && !selectedSubjectId) {
              setSelectedSubjectId(data.subjects[0].id);
            }
          }
        }
      } catch (err) {
        console.error("Fetch subjects error:", err);
      } finally {
        if (!cancelled) setLoadingSubjects(false);
      }
    }
    loadSubjects();
    return () => {
      cancelled = true;
    };
  }, [selectedSubjectId]);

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
      <PageHeader
        title="AI Question Generator"
        description="Configure a targeted quiz grounded in your saved syllabus and study materials."
        badge={<Badge variant="accent">Adaptive</Badge>}
      />

      {error && <Alert variant="error">{error}</Alert>}

      {generating ? (
        <Card className="p-10 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-brand-soft text-brand flex items-center justify-center mx-auto">
            <Zap className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-ink">Generating Quiz Questions</h2>
            <p className="text-sm text-brand mt-1">{progressMessages[progressStep]}</p>
          </div>
          <div className="max-w-xs mx-auto">
            <ProgressBar
              value={((progressStep + 1) / progressMessages.length) * 100}
              tone="brand"
              label="Quiz generation progress"
            />
          </div>
          <p className="text-xs text-ink-muted max-w-sm mx-auto">
            Questions and explanations are derived from your active subject curriculum.
          </p>
        </Card>
      ) : (
        <Card className="p-6 sm:p-7">
          <form onSubmit={handleGenerate} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="qg-subject"
                  className="text-xs font-medium text-ink mb-1.5 flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                  <span>Subject</span>
                </label>
                <Select
                  id="qg-subject"
                  value={selectedSubjectId}
                  onChange={(e) => {
                    setSelectedSubjectId(e.target.value);
                    setSelectedUnitId("");
                    setSelectedTopicId("");
                  }}
                  disabled={loadingSubjects}
                >
                  {subjects.length === 0 && <option value="">No subjects available</option>}
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <label htmlFor="qg-unit" className="block text-xs font-medium text-ink mb-1.5">
                  Section / Unit (Optional)
                </label>
                <Select
                  id="qg-unit"
                  value={selectedUnitId}
                  onChange={(e) => {
                    setSelectedUnitId(e.target.value);
                    setSelectedTopicId("");
                  }}
                >
                  <option value="">All Sections in Subject</option>
                  {availableUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div>
              <label
                htmlFor="qg-topic"
                className="text-xs font-medium text-ink mb-1.5 flex items-center gap-1.5"
              >
                <Target className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                <span>Target Topic</span>
              </label>
              <Select
                id="qg-topic"
                value={selectedTopicId}
                onChange={(e) => setSelectedTopicId(e.target.value)}
              >
                <option value="">All Topics in Selection</option>
                {availableTopics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <span className="block text-xs font-medium text-ink mb-2">Difficulty Tier</span>
              <div className="grid grid-cols-3 gap-3">
                {(["easy", "medium", "hard"] as const).map((level) => {
                  const active = difficulty === level;
                  return (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setDifficulty(level)}
                      aria-pressed={active}
                      className={`py-2.5 px-3 rounded-xl text-xs font-semibold capitalize transition-colors border cursor-pointer focus-ring ${
                        active
                          ? level === "easy"
                            ? "bg-success-soft text-success border-success/40"
                            : level === "medium"
                            ? "bg-brand-soft text-brand border-brand/40"
                            : "bg-danger-soft text-danger border-danger/40"
                          : "bg-surface-secondary text-ink-muted border-line hover:text-ink"
                      }`}
                    >
                      {level}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="qg-type" className="block text-xs font-medium text-ink mb-1.5">
                  Question Format
                </label>
                <Select
                  id="qg-type"
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value as "mcq" | "true_false")}
                >
                  <option value="mcq">Multiple Choice (4 Options)</option>
                  <option value="true_false">True / False</option>
                </Select>
              </div>

              <div>
                <label htmlFor="qg-count" className="block text-xs font-medium text-ink mb-1.5">
                  Number of Questions
                </label>
                <Select id="qg-count" value={count} onChange={(e) => setCount(e.target.value)}>
                  <option value="5">5 Questions (~5 mins)</option>
                  <option value="10">10 Questions (~10 mins)</option>
                  <option value="15">15 Questions (~15 mins)</option>
                  <option value="20">20 Questions (~20 mins)</option>
                </Select>
              </div>
            </div>

            <div className="pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-ink-muted">
                Questions are derived from your uploaded notes and syllabus.
              </span>

              <Button type="submit" size="lg" disabled={subjects.length === 0}>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Generate Quiz</span>
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}

export default function QuizGeneratePage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="text-ink-muted text-center py-10 text-sm">Loading...</div>}>
        <QuizGeneratorForm />
      </Suspense>
    </DashboardLayout>
  );
}
