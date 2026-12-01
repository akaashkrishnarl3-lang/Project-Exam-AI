"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  Upload,
  FileText,
  Sparkles,
  CheckCircle2,
  Trash2,
  Plus,
  Loader2,
  AlertCircle,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Zap,
  Layers,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  RefreshCw,
  Clock,
  Calendar,
  Tag,
  GraduationCap,
} from "lucide-react";
import Link from "next/link";
import { ExtractedSubject, ExtractedSection, ExtractedUnit, ExtractedTopic } from "@/lib/ai/service";

function parseMetadataFromDescription(desc?: string | null) {
  if (!desc) return { code: null, semester: null, credits: null, programme: null, cleanDesc: "" };
  const lines = desc.split("\n");
  const firstLine = lines[0] || "";
  let code: string | null = null;
  let semester: string | null = null;
  let credits: string | null = null;
  let programme: string | null = null;

  if (firstLine.includes("|") || firstLine.includes("Code:") || firstLine.includes("Semester:")) {
    const parts = firstLine.split("|").map((p) => p.trim());
    for (const p of parts) {
      if (p.toLowerCase().startsWith("code:")) code = p.replace(/^code:\s*/i, "").trim();
      if (p.toLowerCase().startsWith("semester:")) semester = p.replace(/^semester:\s*/i, "").trim();
      if (p.toLowerCase().startsWith("credits:")) credits = p.replace(/^credits:\s*/i, "").trim();
      if (p.toLowerCase().startsWith("programme:")) programme = p.replace(/^programme:\s*/i, "").trim();
    }
  }

  const cleanDesc = (code || semester || credits || programme) ? lines.slice(1).join("\n").trim() : desc;
  return { code, semester, credits, programme, cleanDesc };
}

function parseSubtopicsFromTopicDescription(desc?: string | null): { subtopics: string[]; textDesc: string } {
  if (!desc) return { subtopics: [], textDesc: "" };
  const subtopicMatch = desc.match(/Subtopics:\s*([^)]+)/i);
  if (subtopicMatch) {
    const subtopics = subtopicMatch[1].split(",").map((s) => s.trim()).filter(Boolean);
    const textDesc = desc.replace(/\(?Subtopics:[^)]+\)?/i, "").trim();
    return { subtopics, textDesc };
  }
  return { subtopics: [], textDesc: desc };
}

function getAdaptiveSectionLabel(units: { name: string }[] = []): string {
  if (units.length === 0) return "0 Sections";
  const firstName = units[0]?.name.toLowerCase() || "";
  if (firstName.includes("module")) return `${units.length} Module${units.length === 1 ? "" : "s"}`;
  if (firstName.includes("chapter")) return `${units.length} Chapter${units.length === 1 ? "" : "s"}`;
  if (firstName.includes("unit")) return `${units.length} Unit${units.length === 1 ? "" : "s"}`;
  return `${units.length} Section${units.length === 1 ? "" : "s"}`;
}

interface SavedTopic {
  id: string;
  name: string;
  description?: string | null;
  order: number;
}

interface SavedUnit {
  id: string;
  name: string;
  order: number;
  topics: SavedTopic[];
}

interface SavedSubject {
  id: string;
  name: string;
  description?: string | null;
  examDate?: string | null;
  daysRemaining?: number | null;
  dailyStudyMinutes: number;
  targetScore: number;
  unitsCount: number;
  topicsCount: number;
  units?: SavedUnit[];
}

const EXTRACTION_STEPS = [
  "Uploading syllabus...",
  "Reading PDF...",
  "Extracting syllabus structure...",
  "Identifying subjects...",
  "Organizing units and topics...",
  "Validating extracted syllabus...",
  "Preparing review...",
];

export default function SyllabusPage() {
  // Existing saved subjects from DB (Source of Truth)
  const [savedSubjects, setSavedSubjects] = useState<SavedSubject[]>([]);
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [expandedSubjects, setExpandedSubjects] = useState<Record<string, boolean>>({});

  // Upload & Extraction workflow state
  const [showUploadCard, setShowUploadCard] = useState(false);
  const [activeTab, setActiveTab] = useState<"upload" | "paste">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [error, setError] = useState("");

  // Extracted subjects for review
  const [extractedSubjects, setExtractedSubjects] = useState<ExtractedSubject[] | null>(null);
  const [activeSubjectIndex, setActiveSubjectIndex] = useState(0);
  const [subjectUpdateModes, setSubjectUpdateModes] = useState<Record<number, "replace" | "create_new">>({});
  const [showMetadataInputs, setShowMetadataInputs] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Fetch saved subjects from the database (shared with /subjects)
  const fetchSavedSubjects = useCallback(async () => {
    try {
      const res = await fetch("/api/subjects");
      if (res.ok) {
        const data = await res.json();
        const subs: SavedSubject[] = data.subjects || [];
        setSavedSubjects(subs);

        // Expand the first subject by default if none are expanded
        if (subs.length > 0) {
          setExpandedSubjects((prev) => {
            if (Object.keys(prev).length === 0) {
              return { [subs[0].id]: true };
            }
            return prev;
          });
        }
      }
    } catch (err) {
      console.error("Fetch subjects error on syllabus page:", err);
    } finally {
      setLoadingSubjects(false);
    }
  }, []);

  useEffect(() => {
    fetchSavedSubjects();
  }, [fetchSavedSubjects]);

  const toggleSubjectExpanded = (id: string) => {
    setExpandedSubjects((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // AI / Document extraction handler
  const handleExtract = async () => {
    setError("");
    setAnalyzing(true);
    setCurrentStepIndex(0);
    setExtractedSubjects(null);

    const stepInterval = setInterval(() => {
      setCurrentStepIndex((prev) => (prev < EXTRACTION_STEPS.length - 1 ? prev + 1 : prev));
    }, 700);

    try {
      let res: Response;
      if (activeTab === "upload") {
        if (!file) throw new Error("Please select a syllabus document (PDF, TXT, or MD).");
        if (file.size > 15 * 1024 * 1024) throw new Error("File size exceeds 15MB limit.");

        const formData = new FormData();
        formData.append("file", file);
        res = await fetch("/api/syllabus/extract", {
          method: "POST",
          body: formData,
        });
      } else {
        if (!pastedText.trim() || pastedText.trim().length < 15) {
          throw new Error("Please paste meaningful syllabus text (at least 15 characters).");
        }
        res = await fetch("/api/syllabus/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: pastedText.trim() }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to extract syllabus from document.");
      }

      const subjects: ExtractedSubject[] = data.subjects || [];
      if (subjects.length === 0) {
        throw new Error("No subjects could be extracted from this document.");
      }

      setExtractedSubjects(subjects);
      setActiveSubjectIndex(0);

      // Check for collisions with existing saved subjects
      const initialModes: Record<number, "replace" | "create_new"> = {};
      subjects.forEach((sub, idx) => {
        const match = savedSubjects.find(
          (s) => s.name.trim().toLowerCase() === sub.name.trim().toLowerCase()
        );
        initialModes[idx] = match ? "replace" : "create_new";
      });
      setSubjectUpdateModes(initialModes);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error analyzing syllabus");
    } finally {
      clearInterval(stepInterval);
      setAnalyzing(false);
    }
  };

  // Subject review editing handlers
  const handleUpdateSubjectName = (index: number, newName: string) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    updated[index].name = newName;
    setExtractedSubjects(updated);
  };

  const handleUpdateSubjectCode = (index: number, newCode: string) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    updated[index].code = newCode || null;
    setExtractedSubjects(updated);
  };

  const handleUpdateSubjectSemester = (index: number, newSem: string) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    updated[index].semester = newSem || null;
    setExtractedSubjects(updated);
  };

  const handleUpdateSubjectCredits = (index: number, newCredits: string) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    const val = parseFloat(newCredits);
    updated[index].credits = isNaN(val) ? null : val;
    setExtractedSubjects(updated);
  };

  const handleUpdateSubjectProgramme = (index: number, newProg: string) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    updated[index].programme = newProg || null;
    setExtractedSubjects(updated);
  };

  const handleUpdateSubjectDepartment = (index: number, newDept: string) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    updated[index].department = newDept || null;
    setExtractedSubjects(updated);
  };

  const handleAddSubject = () => {
    if (!extractedSubjects) return;
    const newSub: ExtractedSubject = {
      name: "New Subject",
      code: null,
      programme: extractedSubjects[0]?.programme || null,
      department: extractedSubjects[0]?.department || null,
      degree: null,
      semester: extractedSubjects[0]?.semester || null,
      academicYear: extractedSubjects[0]?.academicYear || null,
      credits: null,
      duration: null,
      description: null,
      objectives: [],
      outcomes: [],
      prerequisites: [],
      sections: [
        {
          name: "Module 1",
          type: "module",
          order: 1,
          topics: [{ name: "Topic 1", subtopics: [] }],
        },
      ],
      units: [],
    };
    newSub.units = newSub.sections;
    const updated = [...extractedSubjects, newSub];
    setExtractedSubjects(updated);
    setActiveSubjectIndex(updated.length - 1);
  };

  const handleRemoveSubject = (index: number) => {
    if (!extractedSubjects) return;
    if (extractedSubjects.length <= 1) {
      alert("A syllabus must have at least one subject.");
      return;
    }
    const updated = extractedSubjects.filter((_, idx) => idx !== index);
    setExtractedSubjects(updated);
    setActiveSubjectIndex((prev) => (prev >= updated.length ? updated.length - 1 : prev));
  };

  // Section Handlers
  const handleAddSection = (subIdx: number) => {
    if (!extractedSubjects) return;
    const secName = prompt("Enter section heading (e.g. Module 3: Advanced Concepts, Chapter 2: Cells, Unit I):");
    if (!secName || !secName.trim()) return;

    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    const newSec: ExtractedSection = {
      name: secName.trim(),
      type: "unit",
      order: list.length + 1,
      topics: [],
    };
    list.push(newSec);
    updated[subIdx].sections = list;
    updated[subIdx].units = list;
    setExtractedSubjects(updated);
  };

  const handleUpdateSectionName = (subIdx: number, secIdx: number, newName: string) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    list[secIdx].name = newName;
    setExtractedSubjects(updated);
  };

  const handleDeleteSection = (subIdx: number, secIdx: number) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    list.splice(secIdx, 1);
    list.forEach((sec, idx) => {
      sec.order = idx + 1;
    });
    setExtractedSubjects(updated);
  };

  const handleMoveSectionUp = (subIdx: number, secIdx: number) => {
    if (!extractedSubjects || secIdx <= 0) return;
    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    const temp = list[secIdx];
    list[secIdx] = list[secIdx - 1];
    list[secIdx - 1] = temp;
    list.forEach((sec, idx) => {
      sec.order = idx + 1;
    });
    setExtractedSubjects(updated);
  };

  const handleMoveSectionDown = (subIdx: number, secIdx: number) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    if (secIdx >= list.length - 1) return;
    const temp = list[secIdx];
    list[secIdx] = list[secIdx + 1];
    list[secIdx + 1] = temp;
    list.forEach((sec, idx) => {
      sec.order = idx + 1;
    });
    setExtractedSubjects(updated);
  };

  // Topic Handlers
  const handleAddTopic = (subIdx: number, secIdx: number) => {
    if (!extractedSubjects) return;
    const topicName = prompt("Enter new Topic name:");
    if (!topicName || !topicName.trim()) return;

    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    list[secIdx].topics.push({
      name: topicName.trim(),
      subtopics: [],
    });
    setExtractedSubjects(updated);
  };

  const handleUpdateTopicName = (subIdx: number, secIdx: number, topIdx: number, newName: string) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    list[secIdx].topics[topIdx].name = newName;
    setExtractedSubjects(updated);
  };

  const handleDeleteTopic = (subIdx: number, secIdx: number, topIdx: number) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    list[secIdx].topics.splice(topIdx, 1);
    setExtractedSubjects(updated);
  };

  const handleMoveTopicUp = (subIdx: number, secIdx: number, topIdx: number) => {
    if (!extractedSubjects || topIdx <= 0) return;
    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    const topics = list[secIdx].topics;
    const temp = topics[topIdx];
    topics[topIdx] = topics[topIdx - 1];
    topics[topIdx - 1] = temp;
    setExtractedSubjects(updated);
  };

  const handleMoveTopicDown = (subIdx: number, secIdx: number, topIdx: number) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    const topics = list[secIdx].topics;
    if (topIdx >= topics.length - 1) return;
    const temp = topics[topIdx];
    topics[topIdx] = topics[topIdx + 1];
    topics[topIdx + 1] = temp;
    setExtractedSubjects(updated);
  };

  // Subtopic Handlers
  const handleAddSubtopic = (subIdx: number, secIdx: number, topIdx: number) => {
    if (!extractedSubjects) return;
    const subtopName = prompt("Enter subtopic name:");
    if (!subtopName || !subtopName.trim()) return;

    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    if (!list[secIdx].topics[topIdx].subtopics) {
      list[secIdx].topics[topIdx].subtopics = [];
    }
    list[secIdx].topics[topIdx].subtopics.push(subtopName.trim());
    setExtractedSubjects(updated);
  };

  const handleDeleteSubtopic = (subIdx: number, secIdx: number, topIdx: number, subtopIdx: number) => {
    if (!extractedSubjects) return;
    const updated = [...extractedSubjects];
    const list = updated[subIdx].sections || updated[subIdx].units;
    list[secIdx].topics[topIdx].subtopics.splice(subtopIdx, 1);
    setExtractedSubjects(updated);
  };

  const handleConfirmAndSave = async () => {
    if (!extractedSubjects || extractedSubjects.length === 0) return;
    setSaving(true);
    setError("");

    try {
      const payloadSubjects = extractedSubjects.map((sub, idx) => {
        const match = savedSubjects.find(
          (s) => s.name.trim().toLowerCase() === sub.name.trim().toLowerCase()
        );
        const updateMode = subjectUpdateModes[idx] || "create_new";
        const sectionsList = sub.sections && sub.sections.length > 0 ? sub.sections : sub.units || [];

        return {
          name: sub.name.trim(),
          code: sub.code?.trim() || null,
          programme: sub.programme?.trim() || null,
          department: sub.department?.trim() || null,
          degree: sub.degree?.trim() || null,
          semester: sub.semester?.trim() || null,
          academicYear: sub.academicYear?.trim() || null,
          credits: sub.credits || null,
          description: sub.description?.trim() || null,
          objectives: sub.objectives || [],
          outcomes: sub.outcomes || [],
          prerequisites: sub.prerequisites || [],
          existingSubjectId: match ? match.id : null,
          updateMode: match ? updateMode : "create_new",
          sections: sectionsList.map((sec, secIdx) => ({
            name: sec.name.trim(),
            type: sec.type || "unit",
            order: secIdx + 1,
            topics: sec.topics.map((t) => ({
              name: t.name.trim(),
              subtopics: t.subtopics || [],
              description: t.description || null,
            })),
          })),
          units: sectionsList.map((sec, secIdx) => ({
            name: sec.name.trim(),
            order: secIdx + 1,
            topics: sec.topics.map((t) => ({
              name: t.name.trim(),
              subtopics: t.subtopics || [],
              description: t.description || null,
            })),
          })),
        };
      });

      const res = await fetch("/api/syllabus/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subjects: payloadSubjects }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to confirm and save syllabus.");
      }

      setSaveSuccess(true);
      await fetchSavedSubjects();

      setTimeout(() => {
        setExtractedSubjects(null);
        setFile(null);
        setPastedText("");
        setShowUploadCard(false);
        setSaveSuccess(false);
      }, 1200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error saving syllabus to database.");
    } finally {
      setSaving(false);
    }
  };

  const currentSubject = extractedSubjects ? extractedSubjects[activeSubjectIndex] : null;
  const currentSubjectMatch = currentSubject
    ? savedSubjects.find((s) => s.name.trim().toLowerCase() === currentSubject.name.trim().toLowerCase())
    : null;

  return (
    <DashboardLayout>
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Syllabus Management & AI Extraction
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Upload course documents or paste outlines to extract structured, subject-wise curriculum hierarchies.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setShowUploadCard((prev) => !prev);
              if (extractedSubjects) setExtractedSubjects(null);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{showUploadCard || extractedSubjects ? "Close Uploader" : "Upload Syllabus PDF"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-red-400" />
          <div className="flex-1">
            <p className="font-semibold">{error}</p>
            <p className="text-[11px] text-red-400/80 mt-0.5">
              Please check your document formatting or try pasting readable syllabus text.
            </p>
          </div>
        </div>
      )}

      {/* UPLOAD & EXTRACTION INTERFACE */}
      {(showUploadCard || savedSubjects.length === 0 || extractedSubjects) && (
        <div className="space-y-6">
          {/* UPLOAD FORM (when not currently reviewing extracted data) */}
          {!extractedSubjects && (
            <div className="glass-card p-6 md:p-8 rounded-2xl space-y-6">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("upload")}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeTab === "upload"
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Upload Syllabus Document
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("paste")}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      activeTab === "paste"
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    Paste Syllabus Text
                  </button>
                </div>
              </div>

              {activeTab === "upload" ? (
                <div className="space-y-4">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-700 hover:border-indigo-500/80 rounded-2xl p-8 sm:p-10 text-center bg-slate-900/40 hover:bg-slate-900/70 transition-all cursor-pointer group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 group-hover:bg-indigo-500/20 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mx-auto mb-3 transition-colors">
                      <Upload className="w-7 h-7" />
                    </div>

                    <p className="text-sm font-bold text-white mb-1">
                      {file ? file.name : "Select syllabus file (PDF, TXT, MD)"}
                    </p>
                    <p className="text-xs text-slate-400 mb-4">
                      Document-grounded extraction — no dummy data will be generated
                    </p>

                    <button
                      type="button"
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 pointer-events-none"
                    >
                      {file ? "Change Document" : "Browse Files"}
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.txt,.md"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </div>

                  {file && (
                    <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-indigo-400" />
                        <div>
                          <p className="text-xs font-bold text-white truncate max-w-sm">{file.name}</p>
                          <p className="text-[11px] text-slate-400">
                            {(file.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFile(null)}
                        className="text-xs text-slate-500 hover:text-red-400 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-2">
                    Paste Course / Exam Syllabus Text
                  </label>
                  <textarea
                    rows={9}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="Paste course syllabus with subject name, unit headings, modules, and topic bullets..."
                    className="w-full p-4 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none leading-relaxed resize-none"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={handleExtract}
                  disabled={analyzing || (activeTab === "upload" ? !file : !pastedText.trim())}
                  className="px-6 py-2.5 rounded-xl font-bold text-xs bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white shadow-lg shadow-indigo-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing Syllabus...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Analyze & Extract Syllabus</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* 7-STEP PROGRESS LOADING EXPERIENCE (Section 25) */}
          {analyzing && (
            <div className="glass-card p-10 rounded-2xl text-center space-y-5">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mx-auto animate-pulse">
                <Sparkles className="w-7 h-7" />
              </div>

              <div>
                <h3 className="text-lg font-bold text-white tracking-tight">AI Extraction In Progress</h3>
                <p className="text-xs text-indigo-300 font-semibold mt-1">
                  {EXTRACTION_STEPS[currentStepIndex]}
                </p>
              </div>

              <div className="max-w-md mx-auto space-y-2">
                <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-gradient-to-r from-indigo-500 to-purple-500 h-2 rounded-full transition-all duration-300"
                    style={{
                      width: `${((currentStepIndex + 1) / EXTRACTION_STEPS.length) * 100}%`,
                    }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Step {currentStepIndex + 1} of {EXTRACTION_STEPS.length}</span>
                  <span>{Math.round(((currentStepIndex + 1) / EXTRACTION_STEPS.length) * 100)}%</span>
                </div>
              </div>
            </div>
          )}

          {/* EXTRACTION REVIEW SCREEN */}
          {extractedSubjects && !analyzing && currentSubject && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                  <span>
                    Extracted <strong>{extractedSubjects.length} subject(s)</strong> and{" "}
                    <strong>
                      {extractedSubjects.reduce((acc, s) => acc + (s.sections || s.units || []).length, 0)} sections
                    </strong>
                    . You can edit names, reorder sections/topics, add subtopics, or adjust metadata.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setExtractedSubjects(null)}
                  className="text-xs text-indigo-400 hover:underline font-semibold cursor-pointer ml-3 flex-shrink-0"
                >
                  Upload Another
                </button>
              </div>

              {/* Uncertain extraction warning if any section has 0 topics */}
              {((currentSubject.sections && currentSubject.sections.length > 0 ? currentSubject.sections : currentSubject.units) || []).some((s) => s.topics.length === 0) && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-400" />
                  <span>
                    One or more sections have 0 topics. Click &ldquo;+ Add Topic&rdquo; to add topics before confirming.
                  </span>
                </div>
              )}

              <div className="glass-card p-6 md:p-8 rounded-2xl space-y-6">
                {/* Subject Tabs if multi-subject */}
                <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800">
                  {extractedSubjects.map((sub, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveSubjectIndex(idx)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                        activeSubjectIndex === idx
                          ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                          : "bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
                      }`}
                    >
                      <BookOpen className="w-3 h-3" />
                      <span>{sub.name || `Subject ${idx + 1}`}</span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800/80">
                        {(sub.sections || sub.units || []).length}
                      </span>
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddSubject}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-400 hover:text-white border border-dashed border-indigo-500/40 hover:bg-indigo-500/10 flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Subject</span>
                  </button>
                </div>

                {/* Duplicate detection warning */}
                {currentSubjectMatch && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                      <span>
                        Subject already exists: <strong>&ldquo;{currentSubjectMatch.name}&rdquo;</strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="text-[11px] font-semibold text-slate-300">Action:</label>
                      <select
                        value={subjectUpdateModes[activeSubjectIndex] || "replace"}
                        onChange={(e) =>
                          setSubjectUpdateModes({
                            ...subjectUpdateModes,
                            [activeSubjectIndex]: e.target.value as "replace" | "create_new",
                          })
                        }
                        className="bg-slate-800 border border-slate-700 text-xs text-white rounded-lg px-2.5 py-1 outline-none"
                      >
                        <option value="replace">Update Existing Syllabus</option>
                        <option value="create_new">Create as New Subject</option>
                      </select>
                    </div>
                  </div>
                )}

                {/* Subject Metadata Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                      Subject / Course Name
                    </label>
                    <input
                      type="text"
                      value={currentSubject.name}
                      onChange={(e) => handleUpdateSubjectName(activeSubjectIndex, e.target.value)}
                      className="w-full text-base font-bold text-white bg-slate-900/60 border border-slate-700/80 rounded-xl px-4 py-2.5 focus:border-indigo-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                      Subject Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={currentSubject.code || ""}
                      onChange={(e) => handleUpdateSubjectCode(activeSubjectIndex, e.target.value)}
                      placeholder="e.g. COM301 / LAW101"
                      className="w-full text-sm font-mono text-slate-200 bg-slate-900/60 border border-slate-700/80 rounded-xl px-4 py-2.5 focus:border-indigo-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                      Semester (Optional)
                    </label>
                    <input
                      type="text"
                      value={currentSubject.semester || ""}
                      onChange={(e) => handleUpdateSubjectSemester(activeSubjectIndex, e.target.value)}
                      placeholder="e.g. Semester 3 / III"
                      className="w-full text-sm text-slate-200 bg-slate-900/60 border border-slate-700/80 rounded-xl px-4 py-2.5 focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>

                {/* Optional Extended Metadata Toggle */}
                <div className="flex items-center justify-between text-xs text-slate-400 border-t border-slate-800/60 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowMetadataInputs(!showMetadataInputs)}
                    className="text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <GraduationCap className="w-3.5 h-3.5" />
                    <span>{showMetadataInputs ? "Hide Extra Metadata" : "Show Programme, Department & Credits"}</span>
                  </button>

                  {extractedSubjects.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSubject(activeSubjectIndex)}
                      className="text-red-400 hover:text-red-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove Subject</span>
                    </button>
                  )}
                </div>

                {showMetadataInputs && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
                        Programme / Degree
                      </label>
                      <input
                        type="text"
                        value={currentSubject.programme || ""}
                        onChange={(e) => handleUpdateSubjectProgramme(activeSubjectIndex, e.target.value)}
                        placeholder="e.g. B.Com / MBBS / LL.B / B.Tech"
                        className="w-full text-xs text-slate-200 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
                        Department / School
                      </label>
                      <input
                        type="text"
                        value={currentSubject.department || ""}
                        onChange={(e) => handleUpdateSubjectDepartment(activeSubjectIndex, e.target.value)}
                        placeholder="e.g. Department of Commerce"
                        className="w-full text-xs text-slate-200 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">
                        Credits
                      </label>
                      <input
                        type="number"
                        value={currentSubject.credits ?? ""}
                        onChange={(e) => handleUpdateSubjectCredits(activeSubjectIndex, e.target.value)}
                        placeholder="e.g. 4"
                        className="w-full text-xs text-slate-200 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>
                )}

                {/* Sections List */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <Layers className="w-4 h-4 text-indigo-400" />
                      <span>
                        Curriculum Sections ({((currentSubject.sections && currentSubject.sections.length > 0 ? currentSubject.sections : currentSubject.units) || []).length})
                      </span>
                    </h3>

                    <button
                      type="button"
                      onClick={() => handleAddSection(activeSubjectIndex)}
                      className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Section</span>
                    </button>
                  </div>

                  {((currentSubject.sections && currentSubject.sections.length > 0 ? currentSubject.sections : currentSubject.units) || []).map((sec, secIdx) => (
                    <div key={secIdx} className="p-4 sm:p-5 rounded-xl bg-slate-900/70 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 flex-shrink-0">
                            {sec.type || "Section"} {secIdx + 1}
                          </span>
                          <input
                            type="text"
                            value={sec.name}
                            onChange={(e) =>
                              handleUpdateSectionName(activeSubjectIndex, secIdx, e.target.value)
                            }
                            className="text-sm font-bold text-slate-100 bg-transparent border-b border-transparent hover:border-slate-700 focus:border-indigo-500 outline-none py-1 flex-1"
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          {/* Reorder Section buttons */}
                          <button
                            type="button"
                            onClick={() => handleMoveSectionUp(activeSubjectIndex, secIdx)}
                            disabled={secIdx === 0}
                            className="p-1 text-slate-500 hover:text-white disabled:opacity-30 cursor-pointer"
                            title="Move Section Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSectionDown(activeSubjectIndex, secIdx)}
                            disabled={
                              secIdx ===
                              ((currentSubject.sections && currentSubject.sections.length > 0
                                ? currentSubject.sections
                                : currentSubject.units) || []).length -
                                1
                            }
                            className="p-1 text-slate-500 hover:text-white disabled:opacity-30 cursor-pointer"
                            title="Move Section Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleAddTopic(activeSubjectIndex, secIdx)}
                            className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 ml-2 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Topic</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSection(activeSubjectIndex, secIdx)}
                            className="p-1 text-slate-500 hover:text-red-400 cursor-pointer ml-1"
                            title="Delete Section"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Topics */}
                      {sec.topics.length === 0 ? (
                        <p className="text-xs text-slate-500 italic">No topics in this section yet.</p>
                      ) : (
                        <div className="space-y-2 pt-1">
                          {sec.topics.map((t, tIdx) => (
                            <div
                              key={tIdx}
                              className="p-2.5 rounded-lg bg-slate-950/70 border border-slate-800/80 space-y-1.5 group"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <input
                                  type="text"
                                  value={t.name}
                                  onChange={(e) =>
                                    handleUpdateTopicName(
                                      activeSubjectIndex,
                                      secIdx,
                                      tIdx,
                                      e.target.value
                                    )
                                  }
                                  className="text-xs text-slate-200 bg-transparent border-none outline-none flex-1 truncate focus:text-white font-medium"
                                />

                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleAddSubtopic(activeSubjectIndex, secIdx, tIdx)}
                                    className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold px-1.5 py-0.5 rounded hover:bg-slate-800 cursor-pointer"
                                    title="Add Subtopic"
                                  >
                                    + Subtopic
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMoveTopicUp(activeSubjectIndex, secIdx, tIdx)}
                                    disabled={tIdx === 0}
                                    className="p-0.5 text-slate-500 hover:text-white disabled:opacity-20 cursor-pointer"
                                    title="Move Topic Up"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMoveTopicDown(activeSubjectIndex, secIdx, tIdx)}
                                    disabled={tIdx === sec.topics.length - 1}
                                    className="p-0.5 text-slate-500 hover:text-white disabled:opacity-20 cursor-pointer"
                                    title="Move Topic Down"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteTopic(activeSubjectIndex, secIdx, tIdx)}
                                    className="p-0.5 text-slate-500 hover:text-red-400 cursor-pointer"
                                    title="Delete Topic"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              {/* Subtopics Chips */}
                              {t.subtopics && t.subtopics.length > 0 && (
                                <div className="flex flex-wrap gap-1 pt-1 pl-1">
                                  {t.subtopics.map((st, stIdx) => (
                                    <span
                                      key={stIdx}
                                      className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700"
                                    >
                                      <Tag className="w-2.5 h-2.5 text-indigo-400" />
                                      <span>{st}</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleDeleteSubtopic(
                                            activeSubjectIndex,
                                            secIdx,
                                            tIdx,
                                            stIdx
                                          )
                                        }
                                        className="text-slate-400 hover:text-red-400 ml-0.5 cursor-pointer"
                                      >
                                        &times;
                                      </button>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Save Confirmation Button */}
                <div className="pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <span className="text-xs text-slate-400">
                    Total: {extractedSubjects.reduce((acc, s) => acc + (s.sections || s.units || []).reduce((uAcc, u) => uAcc + u.topics.length, 0), 0)} Topics across {extractedSubjects.reduce((acc, s) => acc + (s.sections || s.units || []).length, 0)} Sections
                  </span>

                  <button
                    type="button"
                    onClick={handleConfirmAndSave}
                    disabled={saving || saveSuccess}
                    className="w-full sm:w-auto px-8 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white shadow-xl shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {saving ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving to Database...</span>
                      </>
                    ) : saveSuccess ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Saved Successfully!</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Confirm & Save Syllabus</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SAVED SUBJECT-WISE SYLLABUS EXPLORER (Section 18) */}
      <div className="space-y-4 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-400" />
            <span>Subject-wise Curriculum Tree</span>
          </h2>
          <span className="text-xs text-slate-400">
            {savedSubjects.length} Registered Subject{savedSubjects.length === 1 ? "" : "s"}
          </span>
        </div>

        {loadingSubjects ? (
          <div className="grid grid-cols-1 gap-4 animate-pulse">
            {[1, 2].map((i) => (
              <div key={i} className="h-28 rounded-2xl bg-slate-800/40" />
            ))}
          </div>
        ) : savedSubjects.length === 0 ? (
          <div className="glass-card p-12 text-center rounded-2xl border border-slate-800/80">
            <BookOpen className="w-12 h-12 text-slate-500 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-white">No Syllabus Uploaded Yet</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto mt-1 mb-5">
              Upload your syllabus PDF above or import course outlines to start generating AI questions and customized study plans.
            </p>
            <button
              onClick={() => setShowUploadCard(true)}
              className="px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 cursor-pointer"
            >
              Upload Syllabus PDF
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {savedSubjects.map((sub) => {
              const isExpanded = !!expandedSubjects[sub.id];
              const { code, semester, credits, programme, cleanDesc } = parseMetadataFromDescription(sub.description);

              return (
                <div
                  key={sub.id}
                  className="glass-card rounded-2xl transition-all border border-slate-800/80 overflow-hidden"
                >
                  {/* Subject Header Bar */}
                  <div
                    className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-slate-800/30 transition-colors"
                    onClick={() => toggleSubjectExpanded(sub.id)}
                  >
                    <div className="flex items-start sm:items-center gap-3">
                      <button className="p-1 rounded-md text-slate-400 mt-0.5 sm:mt-0">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-indigo-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-white">
                            {sub.name}
                          </h3>
                          {code && (
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-indigo-300 border border-indigo-500/30">
                              {code}
                            </span>
                          )}
                          {semester && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                              {semester}
                            </span>
                          )}
                          {credits && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                              {credits} Credits
                            </span>
                          )}
                          {programme && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                              {programme}
                            </span>
                          )}
                          {sub.daysRemaining !== null && sub.daysRemaining !== undefined && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                              {sub.daysRemaining} days left
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-1">
                          {cleanDesc || "No description provided."}
                        </p>
                      </div>
                    </div>

                    {/* Quick Stats and Action */}
                    <div className="flex items-center gap-4 sm:gap-6 text-xs text-slate-400 self-end sm:self-auto">
                      <div className="flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-slate-500" />
                        <span>{getAdaptiveSectionLabel(sub.units)}</span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                        <span>{sub.topicsCount} Topics</span>
                      </div>

                      <div onClick={(e) => e.stopPropagation()}>
                        <Link
                          href={`/quiz/generate?subjectId=${sub.id}`}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1 shadow-md shadow-indigo-600/20"
                        >
                          <Zap className="w-3 h-3" />
                          <span>Quiz</span>
                        </Link>
                      </div>
                    </div>
                  </div>

                  {/* Units & Topics Hierarchy Tree (Section 18) */}
                  {isExpanded && (
                    <div className="px-5 pb-6 pt-3 border-t border-slate-800/60 bg-slate-900/30 space-y-4">
                      {sub.units && sub.units.length > 0 ? (
                        sub.units.map((unit) => (
                          <div
                            key={unit.id}
                            className="p-4 rounded-xl bg-slate-900/60 border border-slate-800/80 space-y-2.5"
                          >
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-bold text-slate-200 flex items-center gap-2">
                                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                                <span>{unit.name}</span>
                              </h4>
                              <span className="text-[11px] text-slate-500">
                                {unit.topics.length} topic{unit.topics.length === 1 ? "" : "s"}
                              </span>
                            </div>

                            {unit.topics.length === 0 ? (
                              <p className="text-[11px] text-slate-500 italic pl-3.5">
                                No topics registered in this section.
                              </p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1 pl-3.5">
                                {unit.topics.map((topic) => {
                                  const { subtopics, textDesc } = parseSubtopicsFromTopicDescription(topic.description);

                                  return (
                                    <div
                                      key={topic.id}
                                      className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800 flex flex-col justify-between group hover:border-slate-700 transition-colors gap-1.5"
                                    >
                                      <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-1">
                                          <p className="text-xs text-slate-200 font-medium truncate">
                                            • {topic.name}
                                          </p>
                                          <Link
                                            href={`/quiz/generate?subjectId=${sub.id}&topicId=${topic.id}`}
                                            className="text-[10px] text-indigo-400 hover:text-indigo-300 font-semibold opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                                          >
                                            Quiz &rarr;
                                          </Link>
                                        </div>
                                        {textDesc && (
                                          <p className="text-[10px] text-slate-500 truncate mt-0.5">
                                            {textDesc}
                                          </p>
                                        )}
                                      </div>

                                      {/* Subtopic Chips */}
                                      {subtopics.length > 0 && (
                                        <div className="flex flex-wrap gap-1 pt-1">
                                          {subtopics.map((st, stIdx) => (
                                            <span
                                              key={stIdx}
                                              className="text-[9px] px-1.5 py-0.2 rounded bg-slate-900 text-slate-400 border border-slate-800"
                                            >
                                              {st}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-slate-500 italic">No sections registered for this subject.</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
