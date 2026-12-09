"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  HelpCircle,
  History,
  Plus,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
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

interface PastPaper {
  id: string;
  title: string;
  examYear: string | null;
  filename: string;
  subjectId: string;
  subjectName: string;
  questionsCount: number;
  totalMarks: number;
  createdAt: string;
}

interface StagedQuestion {
  questionNumber?: number;
  questionText: string;
  questionType: string;
  marks: number;
  topicName?: string;
  topicId?: string;
  difficulty: string;
}

interface StagedPaper {
  title: string;
  examYear: string;
  subjectId: string;
  subjectName: string;
  filename: string;
  extractedText: string;
  questions: StagedQuestion[];
}

export default function PastPapersPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [papers, setPapers] = useState<PastPaper[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const [examYear, setExamYear] = useState<string>("2024");
  const [paperTitle, setPaperTitle] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [textInput, setTextInput] = useState<string>("");
  const [uploadMode, setUploadMode] = useState<"file" | "text">("file");
  const [analyzing, setAnalyzing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [stagedPaper, setStagedPaper] = useState<StagedPaper | null>(null);
  const [confirming, setConfirming] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchData = useCallback(async () => {
    try {
      const [subjRes, papersRes] = await Promise.all([
        fetch("/api/subjects"),
        fetch("/api/past-papers"),
      ]);

      if (subjRes.ok) {
        const subjsData = await subjRes.json();
        const subjsList: Subject[] = Array.isArray(subjsData)
          ? subjsData
          : Array.isArray(subjsData?.subjects)
          ? subjsData.subjects
          : [];
        setSubjects(subjsList);
        if (subjsList.length > 0) {
          setSelectedSubjectId((prev) => prev || subjsList[0].id);
        }
      }

      if (papersRes.ok) {
        const data = await papersRes.json();
        setPapers(data.papers || []);
      }
    } catch (err) {
      console.error("Failed to load past papers data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [subjRes, papersRes] = await Promise.all([
          fetch("/api/subjects"),
          fetch("/api/past-papers"),
        ]);

        if (!cancelled && subjRes.ok) {
          const subjsData = await subjRes.json();
          const subjsList: Subject[] = Array.isArray(subjsData)
            ? subjsData
            : Array.isArray(subjsData?.subjects)
            ? subjsData.subjects
            : [];
          setSubjects(subjsList);
          if (subjsList.length > 0) {
            setSelectedSubjectId((prev) => prev || subjsList[0].id);
          }
        }

        if (!cancelled && papersRes.ok) {
          const data = await papersRes.json();
          setPapers(data.papers || []);
        }
      } catch (err) {
        console.error("Failed to load past papers data:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const currentSubject = Array.isArray(subjects)
    ? subjects.find((s) => s.id === (stagedPaper ? stagedPaper.subjectId : selectedSubjectId))
    : undefined;
  const availableTopics = currentSubject?.units?.flatMap((u) => u.topics) || [];

  const handleAnalyzePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId) {
      setError("Please select a subject first.");
      return;
    }

    if (uploadMode === "file" && !file) {
      setError("Please select a PDF or text file to upload.");
      return;
    }

    if (uploadMode === "text" && (!textInput || textInput.trim().length < 30)) {
      setError("Please enter the past paper questions text (at least 30 characters).");
      return;
    }

    setAnalyzing(true);
    setError(null);
    setSuccessMessage(null);
    setStatusMessage("Extracting examination paper text...");

    try {
      let res: Response;
      if (uploadMode === "file" && file) {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("subjectId", selectedSubjectId);
        formData.append("examYear", examYear);
        if (paperTitle) formData.append("title", paperTitle);

        setTimeout(
          () => setStatusMessage("Identifying questions, marks, and topic mappings..."),
          1500
        );

        res = await fetch("/api/past-papers", {
          method: "POST",
          body: formData,
        });
      } else {
        setTimeout(
          () => setStatusMessage("Identifying questions, marks, and topic mappings..."),
          1500
        );

        res = await fetch("/api/past-papers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subjectId: selectedSubjectId,
            examYear,
            title: paperTitle,
            text: textInput,
            filename: `${paperTitle || "Exam"}_${examYear}.txt`,
          }),
        });
      }

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to analyze paper");
      }

      const extracted = json.extractedPaper;
      const initialQuestions: StagedQuestion[] = (extracted.questions || []).map(
        (
          q: {
            questionText?: string;
            question?: string;
            questionType?: string;
            marks?: number;
            topicName?: string;
            topic?: string;
            difficulty?: string;
          },
          idx: number
        ) => ({
          questionNumber: idx + 1,
          questionText: q.questionText || q.question || "",
          questionType: q.questionType || "descriptive",
          marks: q.marks || 5,
          topicName: q.topicName || q.topic || availableTopics[0]?.name || "General",
          difficulty: q.difficulty || "medium",
        })
      );

      setStagedPaper({
        title: paperTitle || extracted.title || `${json.subjectName} Exam (${examYear})`,
        examYear: examYear || extracted.examYear || "2024",
        subjectId: selectedSubjectId,
        subjectName: json.subjectName || currentSubject?.name || "Subject",
        filename: json.filename,
        extractedText: textInput || (file ? file.name : "Uploaded document content"),
        questions: initialQuestions,
      });

      setStatusMessage("");
    } catch (err: unknown) {
      console.error("Paper analysis error:", err);
      setError(
        err instanceof Error ? err.message : "Something went wrong while analyzing the exam paper."
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleUpdateStagedQuestion = (
    index: number,
    field: keyof StagedQuestion,
    value: string | number
  ) => {
    if (!stagedPaper) return;
    const updated = [...stagedPaper.questions];
    updated[index] = { ...updated[index], [field]: value };
    setStagedPaper({ ...stagedPaper, questions: updated });
  };

  const handleDeleteStagedQuestion = (index: number) => {
    if (!stagedPaper) return;
    const updated = stagedPaper.questions.filter((_, i) => i !== index);
    setStagedPaper({ ...stagedPaper, questions: updated });
  };

  const handleAddQuestion = () => {
    if (!stagedPaper) return;
    const newQ: StagedQuestion = {
      questionNumber: stagedPaper.questions.length + 1,
      questionText: "",
      questionType: "descriptive",
      marks: 5,
      topicName: availableTopics[0]?.name || "General",
      difficulty: "medium",
    };
    setStagedPaper({ ...stagedPaper, questions: [...stagedPaper.questions, newQ] });
  };

  const handleConfirmPaper = async () => {
    if (!stagedPaper) return;
    if (stagedPaper.questions.length === 0) {
      setError("Please include at least one valid question before confirming.");
      return;
    }

    setConfirming(true);
    setError(null);

    try {
      const res = await fetch("/api/past-papers/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: stagedPaper.subjectId,
          title: stagedPaper.title,
          examYear: stagedPaper.examYear,
          filename: stagedPaper.filename,
          rawText: stagedPaper.extractedText,
          questions: stagedPaper.questions,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to confirm paper");
      }

      setSuccessMessage("Past exam paper saved and historical patterns updated.");
      setStagedPaper(null);
      setFile(null);
      setTextInput("");
      setPaperTitle("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      fetchData();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to confirm past paper.");
    } finally {
      setConfirming(false);
    }
  };

  const handleDeletePaper = async (id: string) => {
    if (!confirm("Are you sure you want to delete this past exam paper?")) return;
    try {
      const res = await fetch(`/api/past-papers?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        setPapers((prev) => prev.filter((p) => p.id !== id));
      }
    } catch (err) {
      console.error("Delete paper error:", err);
    }
  };

  return (
    <DashboardLayout>
      <PageHeader
        title="Past Papers"
        description="Upload past question papers to extract questions, map topics, and analyze historical frequency."
        actions={
          <>
            <Link
              href="/past-papers/trends"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-surface hover:bg-surface-secondary text-ink border border-line transition-colors"
            >
              <TrendingUp className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span>Exam Trends</span>
            </Link>

            <Link
              href="/past-papers/practice"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-brand hover:bg-brand-hover text-white transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Practice Patterns</span>
            </Link>
          </>
        }
      />

      {error && <Alert variant="error">{error}</Alert>}
      {successMessage && <Alert variant="success">{successMessage}</Alert>}

      {/* Review & Confirm Staged Paper */}
      {stagedPaper && (
        <Card className="p-6 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-line">
            <div>
              <Badge variant="warning" className="mb-1.5">
                Step 2: Review &amp; Confirm Extraction
              </Badge>
              <h2 className="text-lg font-semibold text-ink">{stagedPaper.title}</h2>
              <p className="text-xs text-ink-muted mt-0.5">
                Verify extracted questions, marks, and syllabus topic mappings before saving.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <Button type="button" variant="outline" onClick={() => setStagedPaper(null)}>
                Cancel
              </Button>
              <Button type="button" disabled={confirming} onClick={handleConfirmPaper}>
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                <span>{confirming ? "Saving..." : "Confirm & Save"}</span>
              </Button>
            </div>
          </div>

          <div className="space-y-3">
            {stagedPaper.questions.map((q, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-surface-secondary border border-line space-y-3"
              >
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-lg bg-brand-soft text-brand text-xs font-semibold flex items-center justify-center flex-shrink-0">
                    Q{idx + 1}
                  </span>

                  <div className="flex-1 space-y-3">
                    <Textarea
                      rows={2}
                      value={q.questionText}
                      onChange={(e) =>
                        handleUpdateStagedQuestion(idx, "questionText", e.target.value)
                      }
                      placeholder="Question text..."
                      className="text-xs sm:text-sm py-2"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-ink-muted mb-1">
                          Mapped Topic
                        </label>
                        <Select
                          value={q.topicName}
                          onChange={(e) =>
                            handleUpdateStagedQuestion(idx, "topicName", e.target.value)
                          }
                          className="text-xs py-1.5"
                        >
                          {availableTopics.map((top) => (
                            <option key={top.id} value={top.name}>
                              {top.name}
                            </option>
                          ))}
                          <option value="General">General / Other</option>
                        </Select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-ink-muted mb-1">
                          Marks
                        </label>
                        <Input
                          type="number"
                          min="1"
                          max="50"
                          value={q.marks}
                          onChange={(e) =>
                            handleUpdateStagedQuestion(
                              idx,
                              "marks",
                              parseInt(e.target.value) || 5
                            )
                          }
                          className="text-xs py-1.5"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-ink-muted mb-1">
                          Type
                        </label>
                        <Select
                          value={q.questionType}
                          onChange={(e) =>
                            handleUpdateStagedQuestion(idx, "questionType", e.target.value)
                          }
                          className="text-xs py-1.5"
                        >
                          <option value="descriptive">Descriptive</option>
                          <option value="short">Short Answer</option>
                          <option value="problem">Problem / Numerical</option>
                          <option value="mcq">Multiple Choice</option>
                        </Select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-ink-muted mb-1">
                          Difficulty
                        </label>
                        <Select
                          value={q.difficulty}
                          onChange={(e) =>
                            handleUpdateStagedQuestion(idx, "difficulty", e.target.value)
                          }
                          className="text-xs py-1.5"
                        >
                          <option value="easy">Easy</option>
                          <option value="medium">Medium</option>
                          <option value="hard">Hard</option>
                        </Select>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteStagedQuestion(idx)}
                    title="Delete question"
                    aria-label={`Delete question ${idx + 1}`}
                    className="p-1.5 text-ink-muted hover:text-danger hover:bg-danger-soft rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
            <Button type="button" variant="outline" size="sm" onClick={handleAddQuestion}>
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Question</span>
            </Button>

            <span className="text-xs text-ink-muted">
              {stagedPaper.questions.length} questions • Total Marks:{" "}
              {stagedPaper.questions.reduce((sum, q) => sum + q.marks, 0)}
            </span>
          </div>
        </Card>
      )}

      {/* Upload Section */}
      {!stagedPaper && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-6 sm:p-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-brand" aria-hidden="true" />
                <h2 className="text-base font-semibold text-ink">Upload Question Paper</h2>
              </div>

              <div className="inline-flex p-1 rounded-xl bg-surface-secondary border border-line text-xs">
                <button
                  type="button"
                  onClick={() => setUploadMode("file")}
                  className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                    uploadMode === "file"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  File (PDF / Text)
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMode("text")}
                  className={`px-3 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                    uploadMode === "text"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Paste Text
                </button>
              </div>
            </div>

            <form onSubmit={handleAnalyzePaper} className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="pp-subject" className="block text-xs font-medium text-ink mb-1.5">
                    Subject
                  </label>
                  <Select
                    id="pp-subject"
                    value={selectedSubjectId}
                    onChange={(e) => setSelectedSubjectId(e.target.value)}
                    className="text-xs py-2"
                  >
                    {(Array.isArray(subjects) ? subjects : []).map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div>
                  <label htmlFor="pp-year" className="block text-xs font-medium text-ink mb-1.5">
                    Exam Year
                  </label>
                  <Input
                    id="pp-year"
                    type="text"
                    placeholder="e.g. 2024"
                    value={examYear}
                    onChange={(e) => setExamYear(e.target.value)}
                    className="text-xs py-2"
                  />
                </div>

                <div>
                  <label htmlFor="pp-title" className="block text-xs font-medium text-ink mb-1.5">
                    Paper Title (Optional)
                  </label>
                  <Input
                    id="pp-title"
                    type="text"
                    placeholder="e.g. End-Semester Exam"
                    value={paperTitle}
                    onChange={(e) => setPaperTitle(e.target.value)}
                    className="text-xs py-2"
                  />
                </div>
              </div>

              {uploadMode === "file" ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-line hover:border-brand rounded-2xl p-8 text-center cursor-pointer transition-colors bg-surface-secondary/60"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt,.doc,.docx"
                    onChange={(e) => e.target.files && setFile(e.target.files[0])}
                    className="hidden"
                  />
                  <div className="w-11 h-11 rounded-xl bg-brand-soft text-brand flex items-center justify-center mx-auto mb-3">
                    <FileText className="w-5 h-5" aria-hidden="true" />
                  </div>
                  {file ? (
                    <div>
                      <p className="text-sm font-semibold text-ink">{file.name}</p>
                      <p className="text-xs text-ink-muted mt-1">
                        {(file.size / 1024).toFixed(1)} KB • Click to replace file
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm font-medium text-ink">
                        Click to select a PDF or text question paper
                      </p>
                      <p className="text-xs text-ink-muted mt-1">
                        Supports university papers, midterms, and model exams
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label htmlFor="pp-text" className="block text-xs font-medium text-ink mb-1.5">
                    Question Paper Content
                  </label>
                  <Textarea
                    id="pp-text"
                    rows={8}
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder={`Paste questions text here. Example:\nQ1. Compare short-answer vs analytical principles (10 marks).\nQ2. Define key terms with examples (5 marks).`}
                    className="font-mono text-xs"
                  />
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <span className="text-xs text-ink-muted">
                  AI extracts questions, detects marks, and maps syllabus topics.
                </span>

                <Button type="submit" disabled={analyzing}>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>{analyzing ? statusMessage || "Analyzing..." : "Analyze & Extract"}</span>
                </Button>
              </div>
            </form>
          </Card>

          <Card className="p-6 space-y-4 h-fit">
            <div className="flex items-center gap-2 text-brand">
              <HelpCircle className="w-4 h-4" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-ink">How Past Paper Analysis Works</h2>
            </div>

            <ol className="space-y-3 text-xs text-ink-muted leading-relaxed">
              <li>
                <strong className="text-ink">1. Upload:</strong> Add past examination papers from multiple exam cycles.
              </li>
              <li>
                <strong className="text-ink">2. Cluster Patterns:</strong> Identify repeated questions and recurring topic themes.
              </li>
              <li>
                <strong className="text-ink">3. Prioritize:</strong> Combine historical frequency with your actual quiz accuracy.
              </li>
            </ol>

            <div className="pt-3 border-t border-line">
              <Link
                href="/past-papers/trends"
                className="w-full py-2 rounded-xl text-xs font-medium bg-surface-secondary hover:bg-line text-ink border border-line flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Explore Trend Reports</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>
          </Card>
        </div>
      )}

      {/* Saved Papers */}
      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-line">
          <div>
            <h2 className="text-base font-semibold text-ink">Uploaded Past Papers</h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {papers.length} paper{papers.length === 1 ? "" : "s"} powering trend analysis
            </p>
          </div>

          <Link
            href="/past-papers/trends"
            className="text-xs font-medium text-brand hover:underline inline-flex items-center gap-1"
          >
            <span>View Cross-Paper Analysis</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-36" />
            ))}
          </div>
        ) : papers.length === 0 ? (
          <EmptyState
            icon={History}
            title="No Past Examination Papers Uploaded"
            description="Upload past question papers above to unlock frequency trends and pattern practice."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {papers.map((p) => (
              <div
                key={p.id}
                className="p-4 rounded-xl bg-surface-secondary border border-line space-y-3 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Badge variant="accent">{p.examYear || "Exam"}</Badge>
                    <h3 className="text-sm font-semibold text-ink mt-2 truncate">{p.title}</h3>
                    <p className="text-xs text-ink-muted mt-0.5">{p.subjectName}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeletePaper(p.id)}
                    title="Delete paper"
                    aria-label={`Delete ${p.title}`}
                    className="p-1 text-ink-muted hover:text-danger transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-line text-xs">
                  <div>
                    <span className="text-[11px] text-ink-muted block">Questions</span>
                    <span className="font-semibold text-ink">{p.questionsCount}</span>
                  </div>
                  <div>
                    <span className="text-[11px] text-ink-muted block">Weightage</span>
                    <span className="font-semibold text-ink">{p.totalMarks} Marks</span>
                  </div>
                </div>

                <Link
                  href={`/past-papers/trends?subjectId=${p.subjectId}`}
                  className="w-full py-1.5 rounded-lg text-xs font-medium bg-surface hover:bg-line text-ink border border-line flex items-center justify-center gap-1.5 transition-colors"
                >
                  <TrendingUp className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
                  <span>Analyze Trends</span>
                </Link>
              </div>
            ))}
          </div>
        )}
      </Card>
    </DashboardLayout>
  );
}
