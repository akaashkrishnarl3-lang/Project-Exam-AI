"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import {
  FileText,
  Upload,
  Sparkles,
  CheckCircle2,
  Trash2,
  Plus,
  ArrowRight,
  TrendingUp,
  History,
  AlertCircle,
  HelpCircle,
  Clock,
  Layers,
  Award,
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

  // Upload state
  const [examYear, setExamYear] = useState<string>("2024");
  const [paperTitle, setPaperTitle] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [textInput, setTextInput] = useState<string>("");
  const [uploadMode, setUploadMode] = useState<"file" | "text">("file");
  const [analyzing, setAnalyzing] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Confirmation state
  const [stagedPaper, setStagedPaper] = useState<StagedPaper | null>(null);
  const [confirming, setConfirming] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load initial data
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
        if (subjsList.length > 0 && !selectedSubjectId) {
          setSelectedSubjectId(subjsList[0].id);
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
  }, [selectedSubjectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // All topics for currently selected subject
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

        setTimeout(() => setStatusMessage("AI is identifying questions, marks, and topic mappings..."), 1500);

        res = await fetch("/api/past-papers", {
          method: "POST",
          body: formData,
        });
      } else {
        setTimeout(() => setStatusMessage("AI is identifying questions, marks, and topic mappings..."), 1500);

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
      const initialQuestions: StagedQuestion[] = (extracted.questions || []).map((q: any, idx: number) => ({
        questionNumber: idx + 1,
        questionText: q.questionText || q.question || "",
        questionType: q.questionType || "descriptive",
        marks: q.marks || 5,
        topicName: q.topicName || q.topic || availableTopics[0]?.name || "General",
        difficulty: q.difficulty || "medium",
      }));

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
    } catch (err: any) {
      console.error("Paper analysis error:", err);
      setError(err.message || "Something went wrong while analyzing the exam paper.");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleUpdateStagedQuestion = (index: number, field: keyof StagedQuestion, value: any) => {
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

      setSuccessMessage("Past exam paper saved and historical patterns updated successfully!");
      setStagedPaper(null);
      setFile(null);
      setTextInput("");
      setPaperTitle("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      fetchData();
    } catch (err: any) {
      setError(err.message || "Failed to confirm past paper.");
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
      <div className="space-y-8">
        {/* Header with Quick Navigation */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-500/10 text-sky-400 text-xs font-bold border border-sky-500/20 mb-2">
              <History className="w-3.5 h-3.5" />
              <span>PAST EXAM PAPER ANALYZER</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Past Examination Intelligence
            </h1>
            <p className="text-slate-400 text-sm mt-1 max-w-2xl">
              Upload university, mid-term, or model question papers. Our AI extracts questions, calculates topic appearance frequencies, and clusters repeated question patterns.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Link
              href="/past-papers/trends"
              className="px-4 py-2.5 rounded-xl font-bold text-xs bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 hover:border-sky-500/40 flex items-center gap-2 transition-all shadow-sm"
            >
              <TrendingUp className="w-4 h-4 text-sky-400" />
              <span>Exam Trends &amp; Intelligence</span>
            </Link>

            <Link
              href="/past-papers/practice"
              className="px-4 py-2.5 rounded-xl font-bold text-xs bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white shadow-lg shadow-sky-500/20 flex items-center gap-2 transition-all"
            >
              <Sparkles className="w-4 h-4" />
              <span>Practice Past Patterns</span>
            </Link>
          </div>
        </div>

        {/* Success / Error Alerts */}
        {error && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm flex items-center gap-3">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* SECTION A: HUMAN CONFIRMATION INTERFACE (When a paper is staged) */}
        {stagedPaper && (
          <div className="glass-card p-6 sm:p-8 rounded-2xl border-sky-500/40 bg-gradient-to-b from-slate-900 to-[#0c1222] shadow-2xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-500/10 text-amber-300 text-xs font-semibold border border-amber-500/20 mb-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>STEP 2: REVIEW &amp; CONFIRM EXTRACTION</span>
                </div>
                <h3 className="text-xl font-bold text-white">
                  Review Extracted Questions: {stagedPaper.title}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  We do not blindly trust AI extraction. Verify question text, correct marks, adjust topic mappings, or add missing questions below.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStagedPaper(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={confirming}
                  onClick={handleConfirmPaper}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition-all disabled:opacity-50"
                >
                  {confirming ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Saving Paper...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Confirm &amp; Save Paper</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Questions Table / List */}
            <div className="space-y-4">
              {stagedPaper.questions.map((q, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-slate-700/80 transition-all space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-400 border border-sky-500/20 text-xs font-bold flex items-center justify-center flex-shrink-0">
                      Q{idx + 1}
                    </span>

                    <div className="flex-1 space-y-3">
                      <textarea
                        rows={2}
                        value={q.questionText}
                        onChange={(e) => handleUpdateStagedQuestion(idx, "questionText", e.target.value)}
                        placeholder="Question text..."
                        className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-colors"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        {/* Topic Selector */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                            Mapped Topic
                          </label>
                          <select
                            value={q.topicName}
                            onChange={(e) => handleUpdateStagedQuestion(idx, "topicName", e.target.value)}
                            className="w-full bg-slate-950/70 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                          >
                            {availableTopics.map((top) => (
                              <option key={top.id} value={top.name}>
                                {top.name}
                              </option>
                            ))}
                            <option value="General">General / Other</option>
                          </select>
                        </div>

                        {/* Marks */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                            Marks / Weightage
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="50"
                            value={q.marks}
                            onChange={(e) => handleUpdateStagedQuestion(idx, "marks", parseInt(e.target.value) || 5)}
                            className="w-full bg-slate-950/70 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                          />
                        </div>

                        {/* Question Type */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                            Question Type
                          </label>
                          <select
                            value={q.questionType}
                            onChange={(e) => handleUpdateStagedQuestion(idx, "questionType", e.target.value)}
                            className="w-full bg-slate-950/70 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                          >
                            <option value="descriptive">Descriptive (Long)</option>
                            <option value="short">Short Answer</option>
                            <option value="problem">Problem / Numerical</option>
                            <option value="mcq">Multiple Choice</option>
                          </select>
                        </div>

                        {/* Difficulty */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                            Difficulty Level
                          </label>
                          <select
                            value={q.difficulty}
                            onChange={(e) => handleUpdateStagedQuestion(idx, "difficulty", e.target.value)}
                            className="w-full bg-slate-950/70 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                          >
                            <option value="easy">Easy</option>
                            <option value="medium">Medium</option>
                            <option value="hard">Hard</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteStagedQuestion(idx)}
                      title="Delete question"
                      className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleAddQuestion}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add Question Manually</span>
              </button>

              <span className="text-xs text-slate-400">
                {stagedPaper.questions.length} questions extracted • Total Marks:{" "}
                {stagedPaper.questions.reduce((sum, q) => sum + q.marks, 0)}
              </span>
            </div>
          </div>
        )}

        {/* SECTION B: UPLOAD INTERFACE */}
        {!stagedPaper && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 glass-card p-6 sm:p-8 rounded-2xl border-slate-800 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Upload className="w-5 h-5 text-sky-400" />
                  <h2 className="text-lg font-bold text-white">Upload New Question Paper</h2>
                </div>
                <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setUploadMode("file")}
                    className={`px-3 py-1 rounded-lg font-medium transition-all ${
                      uploadMode === "file" ? "bg-sky-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    File (PDF / Text)
                  </button>
                  <button
                    type="button"
                    onClick={() => setUploadMode("text")}
                    className={`px-3 py-1 rounded-lg font-medium transition-all ${
                      uploadMode === "text" ? "bg-sky-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Paste Text
                  </button>
                </div>
              </div>

              <form onSubmit={handleAnalyzePaper} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Subject Dropdown */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Subject <span className="text-red-400">*</span>
                    </label>
                    <select
                      value={selectedSubjectId}
                      onChange={(e) => setSelectedSubjectId(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
                    >
                      {(Array.isArray(subjects) ? subjects : []).map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Exam Year */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Exam Year <span className="text-red-400">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 2024 or Dec 2023"
                      value={examYear}
                      onChange={(e) => setExamYear(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                    />
                  </div>

                  {/* Paper Title */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Paper Title (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. University End-Semester Exam"
                      value={paperTitle}
                      onChange={(e) => setPaperTitle(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                {uploadMode === "file" ? (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-700/80 hover:border-sky-500/60 rounded-2xl p-8 text-center cursor-pointer transition-colors bg-slate-900/30 group"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.txt,.doc,.docx"
                      onChange={(e) => e.target.files && setFile(e.target.files[0])}
                      className="hidden"
                    />
                    <div className="w-12 h-12 rounded-2xl bg-sky-500/10 text-sky-400 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                      <FileText className="w-6 h-6" />
                    </div>
                    {file ? (
                      <div>
                        <p className="text-sm font-bold text-white">{file.name}</p>
                        <p className="text-xs text-slate-400 mt-1">
                          {(file.size / 1024).toFixed(1)} KB • Click to choose a different file
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm font-semibold text-slate-200">
                          Click or drag question paper PDF / Text file
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Supports University question papers, internal semester tests, or model exams
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Question Paper Content
                    </label>
                    <textarea
                      rows={8}
                      value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder="Paste questions text here. For example:
Q1. Explain normalization and its normal forms with examples (10 marks).
Q2. Differentiate between 2NF and 3NF (5 marks).
Q3. What is Serializability? (5 marks)."
                      className="w-full bg-slate-900 border border-slate-800 rounded-xl p-4 text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500 leading-relaxed"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between pt-2">
                  <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                    <span>AI auto-extracts questions, detects marks &amp; links topics.</span>
                  </div>

                  <button
                    type="submit"
                    disabled={analyzing}
                    className="px-6 py-2.5 rounded-xl font-bold text-xs bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white shadow-lg shadow-sky-600/30 flex items-center gap-2 transition-all disabled:opacity-50"
                  >
                    {analyzing ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>{statusMessage || "Analyzing..."}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Analyze &amp; Extract Questions</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Sidebar Guide & Trend Preview */}
            <div className="space-y-6">
              <div className="glass-card p-6 rounded-2xl border-slate-800 space-y-4">
                <div className="flex items-center gap-2 text-sky-400">
                  <HelpCircle className="w-4 h-4" />
                  <h3 className="font-bold text-sm text-white">How Past Paper Intelligence Works</h3>
                </div>
                <ul className="space-y-3 text-xs text-slate-400 leading-relaxed">
                  <li className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-sky-500/10 text-sky-400 text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">1</span>
                    <span><strong>Upload:</strong> Provide multiple years of past question papers.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-sky-500/10 text-sky-400 text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">2</span>
                    <span><strong>Pattern Clustering:</strong> AI matches repeated questions and conceptually similar variants across exam cycles.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="w-4 h-4 rounded-full bg-sky-500/10 text-sky-400 text-[10px] font-bold flex items-center justify-center flex-shrink-0 mt-0.5">3</span>
                    <span><strong>Personalized Priority:</strong> Combines historical paper frequency with your actual quiz accuracy.</span>
                  </li>
                </ul>

                <div className="pt-3 border-t border-slate-800">
                  <Link
                    href="/past-papers/trends"
                    className="w-full py-2 rounded-xl text-xs font-semibold bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30 flex items-center justify-center gap-1.5 transition-all"
                  >
                    <span>Explore Exam Trend Reports</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SECTION C: EXISTING UPLOADED PAPERS */}
        <div className="glass-card p-6 sm:p-8 rounded-2xl border-slate-800 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-white">Uploaded Past Question Papers</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {papers.length} papers actively powering historical priority and pattern practice
              </p>
            </div>

            <Link
              href="/past-papers/trends"
              className="text-xs text-sky-400 hover:underline font-semibold flex items-center gap-1"
            >
              <span>View Cross-Paper Analysis</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="py-12 text-center text-slate-400 text-sm">Loading past papers...</div>
          ) : papers.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm space-y-2">
              <History className="w-8 h-8 text-slate-500 mx-auto" />
              <p>No past examination papers uploaded yet.</p>
              <p className="text-xs text-slate-500">
                Upload 2022, 2023, or 2024 university papers above to enable trend intelligence.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {papers.map((p) => (
                <div
                  key={p.id}
                  className="p-5 rounded-xl bg-slate-900/60 border border-slate-800/80 hover:border-sky-500/30 transition-all space-y-3 group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20">
                        {p.examYear || "Exam"}
                      </span>
                      <h4 className="text-sm font-bold text-white mt-1.5 group-hover:text-sky-300 transition-colors line-clamp-1">
                        {p.title}
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">{p.subjectName}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeletePaper(p.id)}
                      title="Delete paper"
                      className="p-1 text-slate-500 hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800/60 text-xs text-slate-400">
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase block">Questions</span>
                      <span className="font-semibold text-slate-200">{p.questionsCount} extracted</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase block">Weightage</span>
                      <span className="font-semibold text-slate-200">{p.totalMarks} Marks</span>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Link
                      href={`/past-papers/trends?subjectId=${p.subjectId}`}
                      className="w-full py-1.5 rounded-lg text-xs font-semibold bg-slate-800/80 hover:bg-slate-700/80 text-sky-300 flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Analyze Trends</span>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
