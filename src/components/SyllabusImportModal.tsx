"use client";

import { useState, useRef } from "react";
import {
  CheckCircle2,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type {
  AIMetadataSummary,
  AcademicSubjectExtraction,
  DocumentPageSummary,
  InstitutionInfo,
} from "@/lib/documents/types";
import SyllabusReviewEditor from "./SyllabusReviewEditor";
import { Alert, Button, Textarea } from "./ui/primitives";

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
  "Uploading document...",
  "Extracting content...",
  "Reading document structure...",
  "Identifying academic sections...",
  "Organizing subjects and topics...",
  "Validating extracted information...",
  "Ready for review...",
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

  const [documentId, setDocumentId] = useState<string | null>(null);
  const [extractedSubjects, setExtractedSubjects] = useState<
    AcademicSubjectExtraction[] | null
  >(null);
  const [institution, setInstitution] = useState<InstitutionInfo | null>(null);
  const [pages, setPages] = useState<DocumentPageSummary[]>([]);
  const [rawText, setRawText] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [aiMetadata, setAiMetadata] = useState<AIMetadataSummary | null>(null);
  const [activeSubjectIndex, setActiveSubjectIndex] = useState(0);
  const [subjectUpdateModes, setSubjectUpdateModes] = useState<
    Record<number, "replace" | "create_new">
  >({});
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    if (analyzing || saving) return;
    setFile(null);
    setPastedText("");
    setError("");
    setDocumentId(null);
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
      setCurrentStepIndex((prev) =>
        prev < EXTRACTION_STEPS.length - 1 ? prev + 1 : prev
      );
    }, 900);

    try {
      let res: Response;
      if (activeTab === "upload") {
        if (!file) throw new Error("Please select an academic document to upload.");
        if (file.size > 20 * 1024 * 1024) throw new Error("File size exceeds 20MB limit.");

        const formData = new FormData();
        formData.append("file", file);
        res = await fetch("/api/academic-documents", { method: "POST", body: formData });
      } else {
        if (!pastedText.trim() || pastedText.trim().length < 15) {
          throw new Error("Please paste meaningful syllabus text (at least 15 characters).");
        }
        res = await fetch("/api/academic-documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: pastedText.trim() }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to extract syllabus from document.");
      }

      const subjects: AcademicSubjectExtraction[] = data.subjects || [];
      if (subjects.length === 0) {
        throw new Error("No subjects could be extracted from this document.");
      }

      setDocumentId(data.documentId || null);
      setExtractedSubjects(subjects);
      setInstitution(data.institution || null);
      setPages(data.pages || []);
      setRawText(data.rawText || "");
      setWarnings(data.warnings || []);
      setAiMetadata(data.aiMetadata || null);
      setActiveSubjectIndex(0);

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
        const sectionsList =
          sub.sections && sub.sections.length > 0 ? sub.sections : sub.units || [];

        return {
          ...sub,
          existingSubjectId: match ? match.id : null,
          updateMode: match ? updateMode : "create_new",
          sections: sectionsList.map((sec, secIdx) => ({
            name: sec.name.trim(),
            type: sec.type || "unit",
            order: secIdx + 1,
            sourceRef: sec.sourceRef || null,
            topics: sec.topics.map((t) => ({
              name: t.name.trim(),
              subtopics: t.subtopics || [],
              description: t.description || null,
              confidence: t.confidence,
              needsVerification: t.needsVerification,
              sourceRef: t.sourceRef || null,
            })),
          })),
        };
      });

      const res = await fetch("/api/syllabus/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId, subjects: payloadSubjects }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to confirm and save syllabus.");
      }

      setSaveSuccess(true);
      setTimeout(() => {
        onSuccess();
        handleClose();
      }, 900);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Error saving syllabus to database.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import Academic Document"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-4xl surface-card shadow-xl overflow-hidden my-auto flex flex-col max-h-[90vh]">
        <div className="p-5 border-b border-line flex items-center justify-between bg-surface-secondary/50">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-soft text-brand flex items-center justify-center">
              <Upload className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-ink">
                {extractedSubjects
                  ? "Review Academic Structure"
                  : "Upload Academic Document"}
              </h2>
              <p className="text-xs text-ink-muted">
                {extractedSubjects
                  ? "Verify, edit, reorder, or check original source pages before saving."
                  : "Supports PDF, DOCX, DOC, PPTX, XLSX, CSV, TXT, MD, PNG, and JPG."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={analyzing || saving}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-secondary transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {error && <Alert variant="error">{error}</Alert>}

          {!extractedSubjects && !analyzing && (
            <div className="space-y-5">
              <div className="inline-flex p-1 rounded-xl bg-surface-secondary border border-line">
                <button
                  type="button"
                  onClick={() => setActiveTab("upload")}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === "upload"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Upload Document
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("paste")}
                  className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeTab === "paste"
                      ? "bg-surface text-ink shadow-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  Paste Text
                </button>
              </div>

              {activeTab === "upload" ? (
                <div className="space-y-4">
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-line hover:border-brand rounded-2xl p-8 sm:p-10 text-center bg-surface-secondary/50 transition-colors cursor-pointer"
                  >
                    <div className="w-12 h-12 rounded-xl bg-brand-soft text-brand flex items-center justify-center mx-auto mb-3">
                      <Upload className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-ink mb-1">
                      {file ? file.name : "Click to select an academic document"}
                    </p>
                    <p className="text-xs text-ink-muted mb-4">
                      PDF (text or scanned), DOCX, DOC, PPTX, XLSX, CSV, TXT, MD, PNG, JPG up to
                      20MB
                    </p>
                    <span className="inline-block px-4 py-2 rounded-lg text-xs font-medium bg-surface border border-line text-ink">
                      {file ? "Change File" : "Browse Files"}
                    </span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx,.doc,.txt,.md,.markdown,.pptx,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => setFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </div>

                  {file && (
                    <div className="p-3 rounded-xl bg-surface-secondary border border-line flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <FileText className="w-4 h-4 text-brand" aria-hidden="true" />
                        <div>
                          <p className="text-xs font-semibold text-ink truncate max-w-xs">
                            {file.name}
                          </p>
                          <p className="text-[11px] text-ink-muted">
                            {(file.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFile(null)}
                        aria-label="Remove file"
                        className="text-ink-muted hover:text-danger p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label htmlFor="modal-paste" className="block text-xs font-medium text-ink mb-2">
                    Paste Course or Exam Syllabus Text
                  </label>
                  <Textarea
                    id="modal-paste"
                    rows={10}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="Paste your course outline, units, modules, chapters, or topics..."
                    className="font-mono text-xs resize-none"
                  />
                </div>
              )}
            </div>
          )}

          {analyzing && (
            <div className="py-10 px-6 text-center space-y-5">
              <div className="w-12 h-12 rounded-xl bg-brand-soft text-brand flex items-center justify-center mx-auto">
                <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-ink">
                  {EXTRACTION_STEPS[currentStepIndex]}
                </p>
                <p className="text-xs text-ink-muted">
                  Preserving raw pages and building editable academic hierarchy...
                </p>
              </div>
            </div>
          )}

          {extractedSubjects && !analyzing && (
            <>
              {saveSuccess && (
                <Alert variant="success">Saved confirmed subjects and curriculum structure.</Alert>
              )}
              <SyllabusReviewEditor
                extractedSubjects={extractedSubjects}
                onChangeSubjects={setExtractedSubjects}
                activeSubjectIndex={activeSubjectIndex}
                onChangeActiveSubjectIndex={setActiveSubjectIndex}
                subjectUpdateModes={subjectUpdateModes}
                onChangeUpdateModes={setSubjectUpdateModes}
                existingSubjects={existingSubjects}
                institution={institution}
                pages={pages}
                rawText={rawText}
                warnings={warnings}
                aiMetadata={aiMetadata}
                onResetUpload={() => {
                  setExtractedSubjects(null);
                  setError("");
                }}
              />
            </>
          )}
        </div>

        <div className="p-4 sm:p-5 border-t border-line bg-surface-secondary/50 flex items-center justify-end gap-3">
          {!extractedSubjects ? (
            <>
              <Button type="button" variant="outline" onClick={handleClose} disabled={analyzing}>
                Cancel
              </Button>
              <Button type="button" onClick={handleExtract} disabled={analyzing}>
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Extract Structure</span>
                  </>
                )}
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => setExtractedSubjects(null)}
                disabled={saving}
              >
                Go Back and Edit
              </Button>
              <Button type="button" onClick={handleConfirmAndSave} disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Confirm and Save</span>
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
