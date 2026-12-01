"use client";

import { useState, useRef } from "react";
import {
  Upload,
  FileText,
  Sparkles,
  CheckCircle2,
  Trash2,
  Plus,
  Loader2,
  AlertCircle,
  X,
  BookOpen,
  Layers,
  ArrowUp,
  ArrowDown,
  Tag,
  GraduationCap,
} from "lucide-react";
import { ExtractedSubject, ExtractedSection, ExtractedTopic } from "@/lib/ai/service";

interface ExistingSubject {
  id: string;
  name: string;
}

interface SyllabusImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  existingSubjects?: ExistingSubject[];
}

const EXTRACTION_STEPS = [
  "Uploading syllabus...",
  "Reading document text...",
  "Extracting academic structure...",
  "Identifying subjects and metadata...",
  "Organizing sections and topics...",
  "Validating curriculum hierarchy...",
  "Preparing review interface...",
];

export default function SyllabusImportModal({
  isOpen,
  onClose,
  onSuccess,
  existingSubjects = [],
}: SyllabusImportModalProps) {
  const [activeTab, setActiveTab] = useState<"upload" | "paste">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [error, setError] = useState("");

  // Extracted subjects for review & edit
  const [extractedSubjects, setExtractedSubjects] = useState<ExtractedSubject[] | null>(null);
  const [activeSubjectIndex, setActiveSubjectIndex] = useState(0);
  const [subjectUpdateModes, setSubjectUpdateModes] = useState<Record<number, "replace" | "create_new">>({});
  const [showMetadataInputs, setShowMetadataInputs] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    if (analyzing || saving) return;
    setFile(null);
    setPastedText("");
    setError("");
    setExtractedSubjects(null);
    setAnalyzing(false);
    setSaving(false);
    setSaveSuccess(false);
    onClose();
  };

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
        const match = existingSubjects.find(
          (es) => es.name.trim().toLowerCase() === sub.name.trim().toLowerCase()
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

  // Subject Metadata Handlers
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

  // Confirmation Handler
  const handleConfirmAndSave = async () => {
    if (!extractedSubjects || extractedSubjects.length === 0) return;
    setSaving(true);
    setError("");

    try {
      const payloadSubjects = extractedSubjects.map((sub, idx) => {
        const match = existingSubjects.find(
          (es) => es.name.trim().toLowerCase() === sub.name.trim().toLowerCase()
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
      setTimeout(() => {
        onSuccess();
        handleClose();
      }, 1000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error saving syllabus to database.");
    } finally {
      setSaving(false);
    }
  };

  const currentSubject = extractedSubjects ? extractedSubjects[activeSubjectIndex] : null;
  const currentSections = currentSubject ? (currentSubject.sections && currentSubject.sections.length > 0 ? currentSubject.sections : currentSubject.units || []) : [];
  const currentSubjectMatch = currentSubject
    ? existingSubjects.find((es) => es.name.trim().toLowerCase() === currentSubject.name.trim().toLowerCase())
    : null;
  const hasEmptySections = currentSections.some((s) => s.topics.length === 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl glass-card rounded-2xl border border-slate-700/80 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                {extractedSubjects ? "Review & Edit Universal Syllabus" : "Import Universal Academic Syllabus"}
              </h2>
              <p className="text-xs text-slate-400">
                {extractedSubjects
                  ? "Verify, edit, reorder, or add subjects, modules, chapters, and topics before saving."
                  : "Upload or paste syllabus content from ANY academic field or educational discipline."}
              </p>
            </div>
          </div>

          <button
            onClick={handleClose}
            disabled={analyzing || saving}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {error && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-red-400" />
              <div className="flex-1">
                <p className="font-semibold">{error}</p>
                <p className="text-[11px] text-red-400/80 mt-0.5">
                  Please verify your document content or paste syllabus text directly.
                </p>
              </div>
            </div>
          )}

          {/* STEP 1: UPLOAD / PASTE FORM */}
          {!extractedSubjects && !analyzing && (
            <div className="space-y-5">
              {/* Tabs */}
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                <button
                  type="button"
                  onClick={() => setActiveTab("upload")}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    activeTab === "upload"
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Upload Syllabus PDF / Document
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

              {activeTab === "upload" ? (
                <div className="space-y-4">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-700 hover:border-indigo-500/80 rounded-2xl p-8 sm:p-12 text-center bg-slate-900/40 hover:bg-slate-900/70 transition-all cursor-pointer group"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 group-hover:bg-indigo-500/20 border border-indigo-500/20 flex items-center justify-center text-indigo-400 mx-auto mb-3 transition-colors">
                      <Upload className="w-7 h-7" />
                    </div>

                    <p className="text-sm font-bold text-white mb-1">
                      {file ? file.name : "Click to select or drag & drop syllabus document"}
                    </p>
                    <p className="text-xs text-slate-400 mb-4">
                      Accepts ANY academic discipline: Medicine, Law, Engineering, Commerce, Arts, Science (.pdf, .txt, .md up to 15MB)
                    </p>

                    <button
                      type="button"
                      className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 inline-block pointer-events-none"
                    >
                      {file ? "Change File" : "Browse Files"}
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
                    <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-indigo-400" />
                        <div>
                          <p className="text-xs font-bold text-white truncate max-w-xs">{file.name}</p>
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
                    Paste Course / Exam Syllabus Text (Any field: Engineering, Law, Medicine, Commerce, Humanities...)
                  </label>
                  <textarea
                    rows={10}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="Paste your course outline, unit headings, modules, chapters, or topic lists here..."
                    className="w-full p-4 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-slate-200 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none leading-relaxed resize-none"
                  />
                </div>
              )}
            </div>
          )}

          {/* STEP 2: EXTRACTION PROGRESS ANIMATION */}
          {analyzing && (
            <div className="py-12 px-6 text-center space-y-6">
              <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mx-auto animate-pulse">
                <Sparkles className="w-7 h-7" />
              </div>

              <div>
                <h3 className="text-lg font-bold text-white tracking-tight">
                  Analyzing Universal Syllabus
                </h3>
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

          {/* STEP 3: HUMAN REVIEW & EDIT SCREEN */}
          {extractedSubjects && !analyzing && currentSubject && (
            <div className="space-y-5">
              {/* Top Banner Notice */}
              <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs flex items-center justify-between">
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
                  onClick={() => {
                    setExtractedSubjects(null);
                    setFile(null);
                    setPastedText("");
                  }}
                  className="text-xs text-indigo-400 hover:underline font-semibold ml-3 flex-shrink-0 cursor-pointer"
                >
                  Upload Another
                </button>
              </div>

              {/* Uncertain extraction warning if any section has 0 topics */}
              {hasEmptySections && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-400" />
                  <span>
                    One or more sections have 0 topics. Click &ldquo;+ Add Topic&rdquo; to add topics before confirming.
                  </span>
                </div>
              )}

              {/* Subject Tabs if multiple subjects found */}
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

              {/* Current Subject Details Card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
                {/* Collision banner */}
                {currentSubjectMatch && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-400 flex-shrink-0" />
                      <span>
                        Matching existing subject found: <strong>&ldquo;{currentSubjectMatch.name}&rdquo;</strong>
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

                {/* Primary Subject Metadata Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                      Subject / Course Name
                    </label>
                    <input
                      type="text"
                      value={currentSubject.name}
                      onChange={(e) => handleUpdateSubjectName(activeSubjectIndex, e.target.value)}
                      className="w-full text-sm font-bold text-white bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                      Subject Code (Optional)
                    </label>
                    <input
                      type="text"
                      value={currentSubject.code || ""}
                      onChange={(e) => handleUpdateSubjectCode(activeSubjectIndex, e.target.value)}
                      placeholder="e.g. COM301 / LAW101"
                      className="w-full text-xs font-mono text-slate-200 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase text-slate-400 mb-1">
                      Semester (Optional)
                    </label>
                    <input
                      type="text"
                      value={currentSubject.semester || ""}
                      onChange={(e) => handleUpdateSubjectSemester(activeSubjectIndex, e.target.value)}
                      placeholder="e.g. Semester 3 / III"
                      className="w-full text-xs text-slate-200 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 outline-none focus:border-indigo-500"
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

                {/* Sections & Topics Hierarchy */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Curriculum Sections ({currentSections.length})</span>
                    </h4>

                    <button
                      type="button"
                      onClick={() => handleAddSection(activeSubjectIndex)}
                      className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Section</span>
                    </button>
                  </div>

                  {currentSections.length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-950/60 border border-dashed border-slate-800 text-center text-xs text-slate-500">
                      No sections detected for this subject. Click &ldquo;Add Section&rdquo; to add one.
                    </div>
                  ) : (
                    currentSections.map((sec, secIdx) => (
                      <div
                        key={secIdx}
                        className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3"
                      >
                        {/* Section Header */}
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
                              className="text-xs font-bold text-white bg-transparent border-b border-transparent hover:border-slate-700 focus:border-indigo-500 outline-none py-0.5 flex-1"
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
                              disabled={secIdx === currentSections.length - 1}
                              className="p-1 text-slate-500 hover:text-white disabled:opacity-30 cursor-pointer"
                              title="Move Section Down"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleAddTopic(activeSubjectIndex, secIdx)}
                              className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 ml-2 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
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

                        {/* Topics List */}
                        {sec.topics.length === 0 ? (
                          <div className="p-2 rounded bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300">
                            No topics in this section yet. Click &ldquo;+ Add Topic&rdquo; above.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {sec.topics.map((t, tIdx) => (
                              <div
                                key={tIdx}
                                className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5 group"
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
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-900/60 flex flex-col sm:flex-row items-center justify-between gap-3">
          {!extractedSubjects ? (
            <div className="w-full flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleClose}
                disabled={analyzing}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleExtract}
                disabled={analyzing || (activeTab === "upload" ? !file : !pastedText.trim())}
                className="px-5 py-2.5 rounded-xl font-bold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Extracting Curriculum...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>Extract Universal Syllabus</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="w-full flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-xs text-slate-400">
                Total: {extractedSubjects.reduce((acc, s) => acc + (s.sections || s.units || []).reduce((uAcc, u) => uAcc + u.topics.length, 0), 0)} Topics across {extractedSubjects.reduce((acc, s) => acc + (s.sections || s.units || []).length, 0)} Sections
              </span>

              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setExtractedSubjects(null)}
                  disabled={saving || saveSuccess}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                >
                  Back
                </button>

                <button
                  type="button"
                  onClick={handleConfirmAndSave}
                  disabled={saving || saveSuccess}
                  className="px-6 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving to Database...</span>
                    </>
                  ) : saveSuccess ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-white" />
                      <span>Saved Successfully!</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-white" />
                      <span>Confirm & Save Syllabus</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
