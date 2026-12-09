"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import SyllabusReviewEditor from "@/components/SyllabusReviewEditor";
import type {
  AIMetadataSummary,
  AcademicSubjectExtraction,
  DocumentPageSummary,
  InstitutionInfo,
} from "@/lib/documents/types";
import {
  AlertCircle,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  Eye,
  FileText,
  FolderPlus,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  X,
  Zap,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";

const ACCEPTED_EXTENSIONS = [
  "pdf",
  "docx",
  "doc",
  "txt",
  "md",
  "markdown",
  "pptx",
  "xlsx",
  "xls",
  "csv",
  "png",
  "jpg",
  "jpeg",
  "webp",
];

const MAX_FILE_BYTES = 20 * 1024 * 1024;

const PROCESSING_STAGES = [
  "Uploading document",
  "Extracting content",
  "Reading document structure",
  "Identifying academic sections",
  "Organizing subjects and topics",
  "Validating extracted information",
  "Ready for review",
];

interface SavedTopic {
  id: string;
  name: string;
  description?: string | null;
  subtopics?: string[];
  sourceRef?: { pageNumber?: number | null; originalText?: string | null } | null;
  confidence?: number | null;
  needsVerification?: boolean;
  order: number;
}

interface SavedUnit {
  id: string;
  name: string;
  sectionType?: string;
  order: number;
  sourceRef?: { pageNumber?: number | null } | null;
  topics: SavedTopic[];
}

interface SavedSubject {
  id: string;
  name: string;
  code?: string | null;
  courseType?: string | null;
  programme?: string | null;
  department?: string | null;
  degree?: string | null;
  semester?: string | null;
  academicYear?: string | null;
  credits?: number | null;
  duration?: string | null;
  description?: string | null;
  objectives?: string[];
  outcomes?: string[];
  prerequisites?: string[];
  examInfo?: {
    maxMarks?: string | null;
    internalMarks?: string | null;
    externalMarks?: string | null;
    examDuration?: string | null;
    questionPaperPattern?: string | null;
    markDistribution?: string[];
  } | null;
  references?: string[];
  practicalInfo?: string | null;
  academicNotes?: string | null;
  institution?: InstitutionInfo | null;
  examDate?: string | null;
  daysRemaining?: number | null;
  dailyStudyMinutes: number;
  targetScore: number;
  unitsCount: number;
  topicsCount: number;
  materialsCount: number;
  linkedDocuments?: {
    id: string;
    filename: string;
    fileExtension: string;
    documentKind: string;
    processingStatus: string;
    ocrUsed: boolean;
  }[];
  units?: SavedUnit[];
}

interface PreservedDocumentSummary {
  id: string;
  filename: string;
  fileType: string;
  fileExtension: string;
  fileSizeBytes: number;
  documentKind: string;
  processingStage: string;
  processingStatus: string;
  errorMessage?: string | null;
  ocrUsed: boolean;
  needsVerification: boolean;
  warnings: string[];
  aiMetadata?: AIMetadataSummary | null;
  pagesCount: number;
  linkedSubjects: { id: string; name: string; code?: string | null }[];
  createdAt: string;
}

interface PreservedDocumentDetail extends PreservedDocumentSummary {
  rawText: string;
  pages: DocumentPageSummary[];
}

function getAdaptiveSectionLabel(units: SavedUnit[] = []): string {
  if (units.length === 0) return "0 Sections";
  const firstType = units[0]?.sectionType?.toLowerCase();
  const firstName = units[0]?.name.toLowerCase() || "";
  if (firstType === "module" || firstName.includes("module")) {
    return `${units.length} Module${units.length === 1 ? "" : "s"}`;
  }
  if (firstType === "chapter" || firstName.includes("chapter")) {
    return `${units.length} Chapter${units.length === 1 ? "" : "s"}`;
  }
  if (firstType === "unit" || firstName.includes("unit")) {
    return `${units.length} Unit${units.length === 1 ? "" : "s"}`;
  }
  return `${units.length} Section${units.length === 1 ? "" : "s"}`;
}

function parseLegacySubtopics(t: SavedTopic): string[] {
  if (Array.isArray(t.subtopics) && t.subtopics.length > 0) return t.subtopics;
  if (!t.description) return [];
  const m = t.description.match(/Subtopics:\s*([^)]+)/i);
  if (!m) return [];
  return m[1]
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function AcademicStructureWorkspace() {
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode");
  const initialTabParam = searchParams.get("tab");

  const [activeView, setActiveView] = useState<"structure" | "upload" | "documents">(
    initialMode === "upload"
      ? "upload"
      : initialTabParam === "documents"
      ? "documents"
      : "structure"
  );

  // Saved data
  const [subjects, setSubjects] = useState<SavedSubject[]>([]);
  const [documents, setDocuments] = useState<PreservedDocumentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSubject, setExpandedSubject] = useState<string | null>(null);
  const [expandedMetadataSubject, setExpandedMetadataSubject] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [programmeFilter, setProgrammeFilter] = useState("all");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [semesterFilter, setSemesterFilter] = useState("all");

  // Upload & Processing Pipeline state
  const [inputMode, setInputMode] = useState<"file" | "paste">("file");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [pastedText, setPastedText] = useState("");
  const [documentKind, setDocumentKind] = useState("syllabus");
  const [isDragging, setIsDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [extractError, setExtractError] = useState("");
  const [failedDocId, setFailedDocId] = useState<string | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<{ index: number } | null>(null);
  const replacePickerRef = useRef<HTMLInputElement>(null);

  // Review state
  const [reviewDocId, setReviewDocId] = useState<string | null>(null);
  const [extractedSubjects, setExtractedSubjects] = useState<AcademicSubjectExtraction[] | null>(
    null
  );
  const [reviewInstitution, setReviewInstitution] = useState<InstitutionInfo | null>(null);
  const [reviewPages, setReviewPages] = useState<DocumentPageSummary[]>([]);
  const [reviewRawText, setReviewRawText] = useState("");
  const [reviewWarnings, setReviewWarnings] = useState<string[]>([]);
  const [reviewAiMetadata, setReviewAiMetadata] = useState<AIMetadataSummary | null>(null);
  const [activeSubjectIndex, setActiveSubjectIndex] = useState(0);
  const [subjectUpdateModes, setSubjectUpdateModes] = useState<
    Record<number, "replace" | "create_new">
  >({});
  const [savingReview, setSavingReview] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState("");

  // Manual Create / Edit Subject Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSubName, setNewSubName] = useState("");
  const [newSubCode, setNewSubCode] = useState("");
  const [newSubProgramme, setNewSubProgramme] = useState("");
  const [newSubSemester, setNewSubSemester] = useState("");
  const [newSubCredits, setNewSubCredits] = useState("");
  const [newSubDesc, setNewSubDesc] = useState("");
  const [newSubExamDate, setNewSubExamDate] = useState("");
  const [newSubStudyMins, setNewSubStudyMins] = useState("60");
  const [newSubTarget, setNewSubTarget] = useState("85");
  const [submittingManual, setSubmittingManual] = useState(false);
  const [actionError, setActionError] = useState("");

  // Inline curriculum editing
  const [activeUnitInput, setActiveUnitInput] = useState<string | null>(null);
  const [newUnitName, setNewUnitName] = useState("");
  const [editingUnit, setEditingUnit] = useState<{ id: string; subjectId: string; name: string } | null>(
    null
  );
  const [activeTopicInput, setActiveTopicInput] = useState<{
    unitId: string;
    subjectId: string;
  } | null>(null);
  const [newTopicName, setNewTopicName] = useState("");
  const [editingTopic, setEditingTopic] = useState<{
    id: string;
    subjectId: string;
    name: string;
    subtopicsText: string;
  } | null>(null);

  // Document viewer modal
  const [inspectDoc, setInspectDoc] = useState<PreservedDocumentDetail | null>(null);
  const [inspectPageNum, setInspectPageNum] = useState<number>(1);
  const [loadingInspect, setLoadingInspect] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      const [subRes, docRes] = await Promise.all([
        fetch("/api/subjects"),
        fetch("/api/academic-documents"),
      ]);
      if (subRes.ok) {
        const data = await subRes.json();
        const list: SavedSubject[] = data.subjects || [];
        setSubjects(list);
        if (list.length > 0) {
          setExpandedSubject((prev) => prev || list[0].id);
        }
      }
      if (docRes.ok) {
        const dData = await docRes.json();
        setDocuments(dData.documents || []);
      }
    } catch (err) {
      console.error("Failed to fetch academic workspace:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [subRes, docRes] = await Promise.all([
          fetch("/api/subjects"),
          fetch("/api/academic-documents"),
        ]);
        if (!cancelled && subRes.ok) {
          const data = await subRes.json();
          const list: SavedSubject[] = data.subjects || [];
          setSubjects(list);
          if (list.length > 0) {
            setExpandedSubject((prev) => prev || list[0].id);
          }
        }
        if (!cancelled && docRes.ok) {
          const dData = await docRes.json();
          setDocuments(dData.documents || []);
        }
      } catch (err) {
        console.error("Initial load error:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // File validation helper
  const validateAndAddFiles = (incoming: FileList | File[]) => {
    setExtractError("");
    const arr = Array.from(incoming);
    const valid: File[] = [];

    for (const f of arr) {
      const ext = f.name.toLowerCase().split(".").pop() || "";
      if (!ACCEPTED_EXTENSIONS.includes(ext)) {
        setExtractError(
          `Unsupported file "${f.name}". Supported formats: PDF, DOCX, DOC, TXT, MD, PPTX, XLSX, CSV, PNG, JPG.`
        );
        return;
      }
      if (f.size === 0) {
        setExtractError(`File "${f.name}" is empty (0 bytes).`);
        return;
      }
      if (f.size > MAX_FILE_BYTES) {
        setExtractError(`File "${f.name}" exceeds the 20MB upload limit.`);
        return;
      }
      valid.push(f);
    }

    setSelectedFiles((prev) => {
      const existingNames = new Set(prev.map((p) => `${p.name}:${p.size}`));
      const deduped = valid.filter((v) => !existingNames.has(`${v.name}:${v.size}`));
      return [...prev, ...deduped].slice(0, 10);
    });
  };

  const applyExtractionPayload = (data: Record<string, unknown>) => {
    const subs = (data.subjects as AcademicSubjectExtraction[]) || [];
    if (subs.length === 0) {
      throw new Error("No academic subjects could be identified in this document.");
    }
    setReviewDocId((data.documentId as string) || null);
    setExtractedSubjects(subs);
    setReviewInstitution((data.institution as InstitutionInfo) || null);
    setReviewPages((data.pages as DocumentPageSummary[]) || []);
    setReviewRawText((data.rawText as string) || "");
    setReviewWarnings((data.warnings as string[]) || []);
    setReviewAiMetadata((data.aiMetadata as AIMetadataSummary) || null);
    setActiveSubjectIndex(0);

    const initialModes: Record<number, "replace" | "create_new"> = {};
    subs.forEach((sub, idx) => {
      const match = subjects.find(
        (es) =>
          es.name.trim().toLowerCase() === sub.name.trim().toLowerCase() ||
          (sub.code && es.code && es.code.trim().toLowerCase() === sub.code.trim().toLowerCase())
      );
      initialModes[idx] = match ? "replace" : "create_new";
    });
    setSubjectUpdateModes(initialModes);
  };

  const handleAnalyze = async () => {
    setExtractError("");
    setFailedDocId(null);
    setExtractedSubjects(null);
    setSaveSuccessMsg("");

    if (inputMode === "file" && selectedFiles.length === 0) {
      setExtractError("Please select or drop at least one academic document.");
      return;
    }
    if (inputMode === "paste" && pastedText.trim().length < 15) {
      setExtractError("Please paste meaningful syllabus text (at least 15 characters).");
      return;
    }

    setProcessing(true);
    setStageIndex(inputMode === "file" ? 0 : 1);

    const timer = setInterval(() => {
      setStageIndex((prev) => (prev < PROCESSING_STAGES.length - 2 ? prev + 1 : prev));
    }, 950);

    try {
      if (inputMode === "file") {
        const formData = new FormData();
        formData.append("documentKind", documentKind);
        for (const f of selectedFiles) {
          formData.append("files", f);
        }

        const data = await new Promise<Record<string, unknown>>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhrRef.current = xhr;
          xhr.open("POST", "/api/academic-documents");

          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable && ev.loaded >= ev.total) {
              setStageIndex((prev) => Math.max(prev, 1));
            }
          };

          xhr.onload = () => {
            try {
              const parsed = JSON.parse(xhr.responseText || "{}");
              if (xhr.status >= 200 && xhr.status < 300) {
                resolve(parsed);
              } else {
                if (parsed.documentId) setFailedDocId(parsed.documentId);
                reject(new Error(parsed.error || "Document extraction failed."));
              }
            } catch {
              reject(new Error("Unexpected server response while processing document."));
            }
          };

          xhr.onerror = () => reject(new Error("Network error during document upload."));
          xhr.onabort = () => reject(new Error("Upload and analysis cancelled."));
          xhr.send(formData);
        });

        applyExtractionPayload(data);
      } else {
        const controller = new AbortController();
        abortRef.current = controller;
        const res = await fetch("/api/academic-documents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            text: pastedText.trim(),
            documentKind,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (data.documentId) setFailedDocId(data.documentId);
          throw new Error(data.error || "Syllabus analysis failed.");
        }
        applyExtractionPayload(data);
      }

      await fetchAll();
    } catch (err: unknown) {
      setExtractError(
        err instanceof Error ? err.message : "Failed to analyze academic document."
      );
    } finally {
      clearInterval(timer);
      xhrRef.current = null;
      abortRef.current = null;
      setProcessing(false);
    }
  };

  const handleCancelProcessing = () => {
    xhrRef.current?.abort();
    abortRef.current?.abort();
  };

  const handleRetryDocument = async (docId: string) => {
    setExtractError("");
    setProcessing(true);
    setStageIndex(3);
    setActiveView("upload");

    try {
      const res = await fetch(`/api/academic-documents/${docId}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFailedDocId(docId);
        throw new Error(data.error || "Retry failed.");
      }
      setFailedDocId(null);
      applyExtractionPayload(data);
      await fetchAll();
    } catch (err: unknown) {
      setExtractError(err instanceof Error ? err.message : "Retry failed.");
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmAndSave = async () => {
    if (!extractedSubjects || extractedSubjects.length === 0) return;
    setSavingReview(true);
    setExtractError("");

    try {
      const payloadSubjects = extractedSubjects.map((sub, idx) => {
        const match = subjects.find(
          (es) =>
            es.name.trim().toLowerCase() === sub.name.trim().toLowerCase() ||
            (sub.code && es.code && es.code.trim().toLowerCase() === sub.code.trim().toLowerCase())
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
        body: JSON.stringify({
          documentId: reviewDocId,
          subjects: payloadSubjects,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save confirmed academic structure.");
      }

      setSaveSuccessMsg(data.message || "Saved academic structure.");
      await fetchAll();
      if (data.subjectId) setExpandedSubject(data.subjectId);

      setTimeout(() => {
        setExtractedSubjects(null);
        setReviewDocId(null);
        setSelectedFiles([]);
        setPastedText("");
        setSaveSuccessMsg("");
        setActiveView("structure");
      }, 900);
    } catch (err: unknown) {
      setExtractError(err instanceof Error ? err.message : "Failed to save academic structure.");
    } finally {
      setSavingReview(false);
    }
  };

  // Manual Subject Creation
  const handleCreateManualSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingManual(true);
    setActionError("");

    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newSubName,
          code: newSubCode || null,
          programme: newSubProgramme || null,
          semester: newSubSemester || null,
          credits: newSubCredits ? parseFloat(newSubCredits) : null,
          description: newSubDesc || null,
          examDate: newSubExamDate || null,
          dailyStudyMinutes: parseInt(newSubStudyMins) || 60,
          targetScore: parseInt(newSubTarget) || 85,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create subject.");

      setShowAddModal(false);
      setNewSubName("");
      setNewSubCode("");
      setNewSubProgramme("");
      setNewSubSemester("");
      setNewSubCredits("");
      setNewSubDesc("");
      setNewSubExamDate("");
      await fetchAll();
      if (data.subject?.id) setExpandedSubject(data.subject.id);
      setActiveView("structure");
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : "Failed to create subject.");
    } finally {
      setSubmittingManual(false);
    }
  };

  const handleDeleteSubject = async (id: string, name: string) => {
    if (!confirm(`Delete "${name}" and all its curriculum units, topics, and quiz history?`)) {
      return;
    }
    const res = await fetch(`/api/subjects/${id}`, { method: "DELETE" });
    if (res.ok) fetchAll();
  };

  const handleAddUnit = async (subjectId: string) => {
    if (!newUnitName.trim()) return;
    const res = await fetch(`/api/subjects/${subjectId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addUnit: { name: newUnitName.trim() } }),
    });
    if (res.ok) {
      setNewUnitName("");
      setActiveUnitInput(null);
      fetchAll();
    }
  };

  const handleSaveUnitRename = async () => {
    if (!editingUnit || !editingUnit.name.trim()) return;
    const res = await fetch(`/api/subjects/${editingUnit.subjectId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ updateUnit: { id: editingUnit.id, name: editingUnit.name.trim() } }),
    });
    if (res.ok) {
      setEditingUnit(null);
      fetchAll();
    }
  };

  const handleDeleteUnit = async (subjectId: string, unitId: string) => {
    if (!confirm("Delete this curriculum section and its topics?")) return;
    const res = await fetch(`/api/subjects/${subjectId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deleteUnitId: unitId }),
    });
    if (res.ok) fetchAll();
  };

  const handleAddTopic = async (subjectId: string, unitId: string) => {
    if (!newTopicName.trim()) return;
    const res = await fetch(`/api/subjects/${subjectId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addTopic: { unitId, name: newTopicName.trim() } }),
    });
    if (res.ok) {
      setNewTopicName("");
      setActiveTopicInput(null);
      fetchAll();
    }
  };

  const handleSaveTopicEdit = async () => {
    if (!editingTopic || !editingTopic.name.trim()) return;
    const subtopics = editingTopic.subtopicsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await fetch(`/api/subjects/${editingTopic.subjectId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        updateTopic: {
          id: editingTopic.id,
          name: editingTopic.name.trim(),
          subtopics,
          needsVerification: false,
        },
      }),
    });
    if (res.ok) {
      setEditingTopic(null);
      fetchAll();
    }
  };

  const handleDeleteTopic = async (subjectId: string, topicId: string) => {
    const res = await fetch(`/api/subjects/${subjectId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deleteTopicId: topicId }),
    });
    if (res.ok) fetchAll();
  };

  const handleInspectDocument = async (docId: string) => {
    setLoadingInspect(true);
    setInspectPageNum(1);
    try {
      const res = await fetch(`/api/academic-documents/${docId}`);
      if (res.ok) {
        const data = await res.json();
        setInspectDoc(data.document);
      }
    } finally {
      setLoadingInspect(false);
    }
  };

  const handleDeleteDocument = async (docId: string, filename: string) => {
    if (!confirm(`Delete uploaded document "${filename}"? Confirmed subjects will remain intact.`)) {
      return;
    }
    const res = await fetch(`/api/academic-documents/${docId}`, { method: "DELETE" });
    if (res.ok) fetchAll();
  };

  // Distinct Programmes, Departments & Semesters for Hierarchy Filtering
  const programmes = Array.from(
    new Set(subjects.map((s) => s.programme).filter((p): p is string => Boolean(p)))
  );
  const departments = Array.from(
    new Set(subjects.map((s) => s.department).filter((d): d is string => Boolean(d)))
  );
  const semesters = Array.from(
    new Set(subjects.map((s) => s.semester).filter((s): s is string => Boolean(s)))
  );

  const filteredSubjects = subjects.filter((s) => {
    if (programmeFilter !== "all" && s.programme !== programmeFilter) return false;
    if (departmentFilter !== "all" && s.department !== departmentFilter) return false;
    if (semesterFilter !== "all" && s.semester !== semesterFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const inMeta =
        s.name.toLowerCase().includes(q) ||
        (s.code || "").toLowerCase().includes(q) ||
        (s.programme || "").toLowerCase().includes(q);
      const inUnits = (s.units || []).some(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          u.topics.some((t) => t.name.toLowerCase().includes(q))
      );
      if (!inMeta && !inUnits) return false;
    }
    return true;
  });

  // Compute current workflow step (1..5)
  const currentWorkflowStep = processing
    ? 2
    : extractedSubjects
    ? saveSuccessMsg
      ? 4
      : 3
    : activeView === "upload"
    ? 1
    : 5;

  const WORKFLOW_STEPS = [
    { num: 1, label: "Upload Document" },
    { num: 2, label: "Processing" },
    { num: 3, label: "Review Structure" },
    { num: 4, label: "Confirm" },
    { num: 5, label: "Manage Syllabus" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Structure & Syllabus"
        description="Unified workspace to upload academic documents, review NLP/AI-extracted curricula, and manage subjects, units, topics, and learning outcomes."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              onClick={() => setShowAddModal(true)}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Subject Manually</span>
            </Button>
            <Button
              onClick={() => {
                setActiveView("upload");
                setExtractError("");
              }}
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Upload Academic Document</span>
            </Button>
          </div>
        }
      />

      {/* Workflow Progress Stepper */}
      <Card className="p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 overflow-x-auto">
          {WORKFLOW_STEPS.map((st, idx) => {
            const done = currentWorkflowStep > st.num;
            const active = currentWorkflowStep === st.num;
            return (
              <div key={st.num} className="flex items-center gap-2 flex-shrink-0">
                <div
                  className={`w-6 h-6 rounded-full text-[11px] font-semibold flex items-center justify-center border ${
                    done
                      ? "bg-success-soft text-success border-success/40"
                      : active
                      ? "bg-brand text-white border-brand"
                      : "bg-surface-secondary text-ink-muted border-line"
                  }`}
                >
                  {done ? <Check className="w-3.5 h-3.5" /> : st.num}
                </div>
                <span
                  className={`text-xs font-medium whitespace-nowrap ${
                    active ? "text-ink font-semibold" : "text-ink-muted"
                  }`}
                >
                  {st.label}
                </span>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <div className="hidden sm:block w-6 h-px bg-line mx-1" />
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Primary View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="inline-flex p-1 rounded-xl bg-surface-secondary border border-line">
          <button
            type="button"
            onClick={() => setActiveView("structure")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeView === "structure"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Subjects &amp; Curriculum ({subjects.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveView("upload")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeView === "upload"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Upload &amp; Extract
          </button>
          <button
            type="button"
            onClick={() => setActiveView("documents")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              activeView === "documents"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            Uploaded Documents ({documents.length})
          </button>
        </div>

        {activeView === "structure" && subjects.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search subjects, units, topics..."
                className="pl-8 py-1.5 text-xs w-52 sm:w-64"
              />
            </div>

            {programmes.length > 0 && (
              <Select
                value={programmeFilter}
                onChange={(e) => setProgrammeFilter(e.target.value)}
                aria-label="Filter by programme"
                className="w-auto py-1.5 text-xs"
              >
                <option value="all">All Programmes</option>
                {programmes.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            )}

            {departments.length > 0 && (
              <Select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                aria-label="Filter by department"
                className="w-auto py-1.5 text-xs"
              >
                <option value="all">All Departments</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </Select>
            )}

            {semesters.length > 0 && (
              <Select
                value={semesterFilter}
                onChange={(e) => setSemesterFilter(e.target.value)}
                aria-label="Filter by semester"
                className="w-auto py-1.5 text-xs"
              >
                <option value="all">All Semesters</option>
                {semesters.map((sem) => (
                  <option key={sem} value={sem}>
                    {sem}
                  </option>
                ))}
              </Select>
            )}
          </div>
        )}
      </div>

      {/* VIEW 1: UPLOAD, PROCESSING & REVIEW */}
      {activeView === "upload" && (
        <div className="space-y-6">
          {extractError && (
            <Alert variant="error" title="Document Processing Notice">
              <div className="space-y-3">
                <p>{extractError}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {failedDocId && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRetryDocument(failedDocId)}
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Retry Analysis (Document Preserved)</span>
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShowAddModal(true)}
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Enter Subject Manually</span>
                  </Button>
                </div>
              </div>
            </Alert>
          )}

          {!extractedSubjects && !processing && (
            <Card className="p-6 sm:p-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="inline-flex p-1 rounded-xl bg-surface-secondary border border-line self-start">
                  <button
                    type="button"
                    onClick={() => setInputMode("file")}
                    className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      inputMode === "file"
                        ? "bg-surface text-ink shadow-xs"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    Upload Files
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode("paste")}
                    className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      inputMode === "paste"
                        ? "bg-surface text-ink shadow-xs"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    Paste Syllabus Text
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="doc-kind" className="text-xs font-medium text-ink-muted">
                    Document Type:
                  </label>
                  <Select
                    id="doc-kind"
                    value={documentKind}
                    onChange={(e) => setDocumentKind(e.target.value)}
                    className="w-auto py-1.5 text-xs"
                  >
                    <option value="syllabus">University / Course Syllabus</option>
                    <option value="curriculum">College / Department Curriculum</option>
                    <option value="course_outline">Subject Outline</option>
                    <option value="regulations">Academic Regulations</option>
                    <option value="lecture_notes">Unit-wise Study Material / Notes</option>
                  </Select>
                </div>
              </div>

              {inputMode === "file" ? (
                <div className="space-y-4">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      if (e.dataTransfer.files?.length) {
                        validateAndAddFiles(e.dataTransfer.files);
                      }
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-2xl p-8 sm:p-10 text-center transition-colors cursor-pointer ${
                      isDragging
                        ? "border-brand bg-brand-soft/40"
                        : "border-line hover:border-brand bg-surface-secondary/50"
                    }`}
                  >
                    <div className="w-12 h-12 rounded-xl bg-brand-soft text-brand flex items-center justify-center mx-auto mb-3">
                      <Upload className="w-6 h-6" aria-hidden="true" />
                    </div>

                    <p className="text-sm font-semibold text-ink mb-1">
                      Drop academic documents here or click to browse
                    </p>
                    <p className="text-xs text-ink-muted mb-4 max-w-lg mx-auto">
                      Supports PDF (including scanned PDFs via OCR), DOCX, DOC, PPTX, XLSX, CSV,
                      TXT, MD, PNG, and JPG up to 20MB per file. Multiple files supported.
                    </p>

                    <span className="inline-block px-4 py-2 rounded-lg text-xs font-medium bg-surface border border-line text-ink">
                      Browse Files
                    </span>

                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.docx,.doc,.txt,.md,.markdown,.pptx,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => {
                        if (e.target.files?.length) validateAndAddFiles(e.target.files);
                        e.target.value = "";
                      }}
                      className="hidden"
                    />

                    <input
                      ref={replacePickerRef}
                      type="file"
                      accept=".pdf,.docx,.doc,.txt,.md,.markdown,.pptx,.xlsx,.xls,.csv,.png,.jpg,.jpeg,.webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        const target = replaceFileInputRef.current;
                        if (f && target) {
                          const ext = f.name.toLowerCase().split(".").pop() || "";
                          if (!ACCEPTED_EXTENSIONS.includes(ext)) {
                            setExtractError(`Unsupported file "${f.name}".`);
                          } else if (f.size > MAX_FILE_BYTES) {
                            setExtractError(`File "${f.name}" exceeds 20MB.`);
                          } else {
                            setSelectedFiles((prev) =>
                              prev.map((item, idx) => (idx === target.index ? f : item))
                            );
                          }
                        }
                        e.target.value = "";
                      }}
                      className="hidden"
                    />
                  </div>

                  {selectedFiles.length > 0 && (
                    <div className="space-y-2">
                      {selectedFiles.map((f, idx) => (
                        <div
                          key={`${f.name}-${idx}`}
                          className="p-3 rounded-xl bg-surface-secondary border border-line flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="w-4 h-4 text-brand flex-shrink-0" aria-hidden="true" />
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-ink truncate">{f.name}</p>
                              <p className="text-[11px] text-ink-muted">
                                {f.name.split(".").pop()?.toUpperCase()} &middot;{" "}
                                {f.size >= 1024 * 1024
                                  ? `${(f.size / (1024 * 1024)).toFixed(2)} MB`
                                  : `${Math.max(1, Math.round(f.size / 1024))} KB`}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 flex-shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                replaceFileInputRef.current = { index: idx };
                                replacePickerRef.current?.click();
                              }}
                              className="text-xs font-medium text-brand hover:underline cursor-pointer"
                            >
                              Replace
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label={`Remove ${f.name}`}
                              className="text-ink-muted hover:text-danger p-1 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label htmlFor="unified-paste" className="block text-xs font-medium text-ink mb-2">
                    Paste Syllabus, Curriculum, or Academic Outline
                  </label>
                  <Textarea
                    id="unified-paste"
                    rows={11}
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder="Paste syllabus content from any subject or discipline (Engineering, Medicine, Commerce, Law, Sciences, Arts, Management, etc.)..."
                    className="font-mono text-xs resize-none"
                  />
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-line">
                <p className="text-xs text-ink-muted">
                  Original files and full extracted text are preserved verbatim. You review everything
                  before saving.
                </p>
                <Button onClick={handleAnalyze}>
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>Extract Academic Structure</span>
                </Button>
              </div>
            </Card>
          )}

          {/* Honest Stage-Based Processing Screen */}
          {processing && (
            <Card className="p-8 sm:p-10 space-y-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-brand-soft text-brand flex items-center justify-center">
                    <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-ink">
                      Processing Academic Document
                    </h3>
                    <p className="text-xs text-ink-muted">{PROCESSING_STAGES[stageIndex]}</p>
                  </div>
                </div>

                <Button variant="outline" size="sm" onClick={handleCancelProcessing}>
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cancel</span>
                </Button>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-line">
                {PROCESSING_STAGES.map((label, idx) => {
                  const done = idx < stageIndex;
                  const active = idx === stageIndex;
                  return (
                    <div key={label} className="flex items-center gap-2.5 text-xs">
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 text-success flex-shrink-0" />
                      ) : active ? (
                        <Loader2 className="w-4 h-4 text-brand animate-spin flex-shrink-0" />
                      ) : (
                        <div className="w-4 h-4 rounded-full border border-line flex-shrink-0" />
                      )}
                      <span
                        className={
                          done
                            ? "text-ink"
                            : active
                            ? "text-brand font-semibold"
                            : "text-ink-muted"
                        }
                      >
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Review & Edit Before Saving */}
          {extractedSubjects && !processing && (
            <Card className="p-6 sm:p-7 space-y-6">
              {saveSuccessMsg && <Alert variant="success">{saveSuccessMsg}</Alert>}

              <SyllabusReviewEditor
                extractedSubjects={extractedSubjects}
                onChangeSubjects={setExtractedSubjects}
                activeSubjectIndex={activeSubjectIndex}
                onChangeActiveSubjectIndex={setActiveSubjectIndex}
                subjectUpdateModes={subjectUpdateModes}
                onChangeUpdateModes={setSubjectUpdateModes}
                existingSubjects={subjects.map((s) => ({ id: s.id, name: s.name }))}
                institution={reviewInstitution}
                pages={reviewPages}
                rawText={reviewRawText}
                warnings={reviewWarnings}
                aiMetadata={reviewAiMetadata}
                onResetUpload={() => {
                  setExtractedSubjects(null);
                  setExtractError("");
                }}
              />

              <div className="pt-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <Button
                  variant="outline"
                  onClick={() => setExtractedSubjects(null)}
                  disabled={savingReview}
                >
                  Go Back and Edit
                </Button>
                <Button onClick={handleConfirmAndSave} disabled={savingReview}>
                  {savingReview ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Confirming &amp; Saving...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Confirm and Save Academic Structure</span>
                    </>
                  )}
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* VIEW 2: CONFIRMED SUBJECTS & CURRICULUM HIERARCHY */}
      {activeView === "structure" && (
        <>
          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-28" />
              ))}
            </div>
          ) : filteredSubjects.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={
                subjects.length === 0
                  ? "No Academic Structure Created Yet"
                  : "No Matching Subjects Found"
              }
              description={
                subjects.length === 0
                  ? "Upload a university syllabus, course outline, spreadsheet, or image to build your structured curriculum, or create a subject manually."
                  : "Try clearing your search query or programme/semester filters."
              }
              action={
                subjects.length === 0 ? (
                  <>
                    <Button onClick={() => setActiveView("upload")}>
                      <Upload className="w-4 h-4" aria-hidden="true" />
                      <span>Upload Academic Document</span>
                    </Button>
                    <Button variant="outline" onClick={() => setShowAddModal(true)}>
                      Add Subject Manually
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearchQuery("");
                      setProgrammeFilter("all");
                      setDepartmentFilter("all");
                      setSemesterFilter("all");
                    }}
                  >
                    Clear Filters
                  </Button>
                )
              }
            />
          ) : (
            <div className="space-y-4">
              {filteredSubjects.map((sub) => {
                const isExpanded = expandedSubject === sub.id;
                const showDetails = expandedMetadataSubject === sub.id;

                return (
                  <Card key={sub.id} className="overflow-hidden">
                    <div
                      role="button"
                      tabIndex={0}
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedSubject(isExpanded ? null : sub.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setExpandedSubject(isExpanded ? null : sub.id);
                        }
                      }}
                      className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-surface-secondary/60 transition-colors focus-ring"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <span className="p-1 text-ink-muted mt-0.5 sm:mt-0">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-brand" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </span>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-ink">{sub.name}</h3>
                            {sub.code && <Badge variant="accent">{sub.code}</Badge>}
                            {sub.semester && <Badge variant="neutral">{sub.semester}</Badge>}
                            {sub.credits !== null && sub.credits !== undefined && (
                              <Badge variant="neutral">{sub.credits} Credits</Badge>
                            )}
                            {sub.programme && <Badge variant="neutral">{sub.programme}</Badge>}
                            {sub.daysRemaining !== null && sub.daysRemaining !== undefined && (
                              <Badge variant="warning">{sub.daysRemaining} days left</Badge>
                            )}
                          </div>
                          <p className="text-xs text-ink-muted mt-1 line-clamp-1">
                            {sub.department || sub.description || "Confirmed curriculum subject"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-ink-muted self-end md:self-auto flex-shrink-0">
                        <div className="flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{getAdaptiveSectionLabel(sub.units)}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{sub.topicsCount} Topics</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{sub.dailyStudyMinutes}m/day</span>
                        </div>

                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <Link
                            href={`/quiz/generate?subjectId=${sub.id}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-brand hover:bg-brand-hover text-white transition-colors"
                          >
                            <Zap className="w-3 h-3" aria-hidden="true" />
                            <span>Quiz</span>
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteSubject(sub.id, sub.name)}
                            className="p-1.5 rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors cursor-pointer focus-ring"
                            title="Delete Subject"
                            aria-label={`Delete ${sub.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-5 pb-6 pt-4 border-t border-line bg-surface-secondary/40 space-y-4">
                        {/* Academic Details, Outcomes, Exam Info, References, Source Docs */}
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedMetadataSubject(showDetails ? null : sub.id)
                              }
                              className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline cursor-pointer"
                            >
                              <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {showDetails
                                  ? "Hide Syllabus Metadata & Exam Details"
                                  : "View Outcomes, Exam Pattern, References & Source"}
                              </span>
                            </button>

                            {sub.linkedDocuments &&
                              sub.linkedDocuments.map((doc) => (
                                <button
                                  key={doc.id}
                                  type="button"
                                  onClick={() => handleInspectDocument(doc.id)}
                                  className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-surface border border-line text-ink-muted hover:text-brand cursor-pointer"
                                >
                                  <FileText className="w-3 h-3" aria-hidden="true" />
                                  <span>{doc.filename}</span>
                                </button>
                              ))}
                          </div>

                          <div className="flex items-center gap-3">
                            <Link
                              href={`/materials`}
                              className="text-xs font-medium text-ink-muted hover:text-ink hover:underline"
                            >
                              Study Materials ({sub.materialsCount})
                            </Link>
                            <button
                              type="button"
                              onClick={() => setActiveUnitInput(sub.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline cursor-pointer"
                            >
                              <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Add Section</span>
                            </button>
                          </div>
                        </div>

                        {showDetails && (
                          <div className="p-4 rounded-xl bg-surface border border-line grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                            <div className="space-y-2">
                              <p className="font-semibold text-ink">Course &amp; Institution Details</p>
                              <ul className="space-y-1 text-ink-muted">
                                <li>
                                  <strong>University / College:</strong>{" "}
                                  {sub.institution?.universityName ||
                                    sub.institution?.collegeName ||
                                    "Not specified"}
                                </li>
                                <li>
                                  <strong>Department:</strong> {sub.department || "Not specified"}
                                </li>
                                <li>
                                  <strong>Regulation / Academic Year:</strong>{" "}
                                  {[sub.institution?.regulation, sub.academicYear]
                                    .filter(Boolean)
                                    .join(" · ") || "Not specified"}
                                </li>
                                <li>
                                  <strong>Exam Pattern / Marks:</strong>{" "}
                                  {[
                                    sub.examInfo?.maxMarks && `Max: ${sub.examInfo.maxMarks}`,
                                    sub.examInfo?.internalMarks &&
                                      `Internal: ${sub.examInfo.internalMarks}`,
                                    sub.examInfo?.externalMarks &&
                                      `External: ${sub.examInfo.externalMarks}`,
                                    sub.examInfo?.examDuration &&
                                      `Duration: ${sub.examInfo.examDuration}`,
                                  ]
                                    .filter(Boolean)
                                    .join(" | ") || "Not specified"}
                                </li>
                              </ul>
                            </div>

                            <div className="space-y-2">
                              <p className="font-semibold text-ink">
                                Outcomes &amp; Recommended References
                              </p>
                              {sub.outcomes && sub.outcomes.length > 0 ? (
                                <ul className="list-disc pl-4 space-y-0.5 text-ink-muted">
                                  {sub.outcomes.slice(0, 6).map((o, i) => (
                                    <li key={i}>{o}</li>
                                  ))}
                                </ul>
                              ) : (
                                <p className="text-ink-muted">No learning outcomes specified.</p>
                              )}
                              {sub.references && sub.references.length > 0 && (
                                <div className="pt-1">
                                  <p className="font-medium text-ink">References:</p>
                                  <ul className="list-disc pl-4 space-y-0.5 text-ink-muted">
                                    {sub.references.slice(0, 5).map((r, i) => (
                                      <li key={i}>{r}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {activeUnitInput === sub.id && (
                          <div className="p-3 rounded-xl bg-surface border border-line flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                            <Input
                              type="text"
                              value={newUnitName}
                              onChange={(e) => setNewUnitName(e.target.value)}
                              placeholder="e.g. Module 3: Core Principles"
                              className="text-xs py-2"
                            />
                            <div className="flex items-center gap-2">
                              <Button size="sm" onClick={() => handleAddUnit(sub.id)}>
                                Save
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setActiveUnitInput(null);
                                  setNewUnitName("");
                                }}
                              >
                                Cancel
                              </Button>
                            </div>
                          </div>
                        )}

                        <div className="space-y-3">
                          {sub.units && sub.units.length > 0 ? (
                            sub.units.map((unit) => (
                              <div
                                key={unit.id}
                                className="p-4 rounded-xl bg-surface border border-line space-y-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  {editingUnit?.id === unit.id ? (
                                    <div className="flex items-center gap-2 flex-1">
                                      <Input
                                        type="text"
                                        value={editingUnit.name}
                                        onChange={(e) =>
                                          setEditingUnit({ ...editingUnit, name: e.target.value })
                                        }
                                        className="text-xs py-1"
                                      />
                                      <Button size="sm" onClick={handleSaveUnitRename}>
                                        Save
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setEditingUnit(null)}
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2 min-w-0">
                                      <h4 className="text-sm font-semibold text-ink truncate">
                                        {unit.name}
                                      </h4>
                                      {unit.sourceRef?.pageNumber && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-secondary border border-line text-ink-muted">
                                          p.{unit.sourceRef.pageNumber}
                                        </span>
                                      )}
                                    </div>
                                  )}

                                  <div className="flex items-center gap-2 flex-shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingUnit({
                                          id: unit.id,
                                          subjectId: sub.id,
                                          name: unit.name,
                                        })
                                      }
                                      aria-label="Edit section name"
                                      className="p-1 text-ink-muted hover:text-ink cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setActiveTopicInput({ unitId: unit.id, subjectId: sub.id })
                                      }
                                      className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" aria-hidden="true" />
                                      <span>Add Topic</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteUnit(sub.id, unit.id)}
                                      aria-label="Delete section"
                                      className="p-1 text-ink-muted hover:text-danger cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {activeTopicInput?.unitId === unit.id && (
                                  <div className="p-2.5 rounded-lg bg-surface-secondary border border-line flex flex-col sm:flex-row gap-2">
                                    <Input
                                      type="text"
                                      value={newTopicName}
                                      onChange={(e) => setNewTopicName(e.target.value)}
                                      placeholder="Topic name..."
                                      className="text-xs py-1.5"
                                    />
                                    <div className="flex items-center gap-2">
                                      <Button
                                        size="sm"
                                        onClick={() => handleAddTopic(sub.id, unit.id)}
                                      >
                                        Add
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setActiveTopicInput(null)}
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  </div>
                                )}

                                {unit.topics && unit.topics.length > 0 ? (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                    {unit.topics.map((topic) => {
                                      const subtopics = parseLegacySubtopics(topic);
                                      const isEditingThis = editingTopic?.id === topic.id;

                                      if (isEditingThis) {
                                        return (
                                          <div
                                            key={topic.id}
                                            className="p-3 rounded-lg bg-surface-secondary border border-brand space-y-2 md:col-span-2"
                                          >
                                            <Input
                                              type="text"
                                              value={editingTopic.name}
                                              onChange={(e) =>
                                                setEditingTopic({
                                                  ...editingTopic,
                                                  name: e.target.value,
                                                })
                                              }
                                              placeholder="Topic name"
                                              className="text-xs py-1.5"
                                            />
                                            <Input
                                              type="text"
                                              value={editingTopic.subtopicsText}
                                              onChange={(e) =>
                                                setEditingTopic({
                                                  ...editingTopic,
                                                  subtopicsText: e.target.value,
                                                })
                                              }
                                              placeholder="Subtopics (comma-separated)"
                                              className="text-xs py-1.5"
                                            />
                                            <div className="flex items-center gap-2">
                                              <Button size="sm" onClick={handleSaveTopicEdit}>
                                                Save Topic
                                              </Button>
                                              <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => setEditingTopic(null)}
                                              >
                                                Cancel
                                              </Button>
                                            </div>
                                          </div>
                                        );
                                      }

                                      return (
                                        <div
                                          key={topic.id}
                                          className="p-3 rounded-lg bg-surface-secondary border border-line flex flex-col justify-between gap-2"
                                        >
                                          <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                              <span className="text-xs font-medium text-ink">
                                                {topic.name}
                                              </span>
                                              {topic.needsVerification && (
                                                <Badge variant="warning">Verify</Badge>
                                              )}
                                              {topic.sourceRef?.pageNumber && (
                                                <span className="text-[10px] text-ink-muted px-1 rounded border border-line">
                                                  p.{topic.sourceRef.pageNumber}
                                                </span>
                                              )}
                                            </div>

                                            <div className="flex items-center gap-1.5 flex-shrink-0">
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setEditingTopic({
                                                    id: topic.id,
                                                    subjectId: sub.id,
                                                    name: topic.name,
                                                    subtopicsText: subtopics.join(", "),
                                                  })
                                                }
                                                aria-label={`Edit ${topic.name}`}
                                                className="text-ink-muted hover:text-ink cursor-pointer"
                                              >
                                                <Edit3 className="w-3 h-3" />
                                              </button>
                                              <button
                                                type="button"
                                                onClick={() => handleDeleteTopic(sub.id, topic.id)}
                                                aria-label={`Delete ${topic.name}`}
                                                className="text-ink-muted hover:text-danger cursor-pointer"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                              <Link
                                                href={`/quiz/generate?topicId=${topic.id}&subjectId=${sub.id}`}
                                                className="text-[11px] font-medium text-brand hover:underline"
                                              >
                                                Practice
                                              </Link>
                                            </div>
                                          </div>

                                          {subtopics.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5">
                                              {subtopics.map((st, stIdx) => (
                                                <span
                                                  key={stIdx}
                                                  className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-surface text-ink-muted border border-line"
                                                >
                                                  <Tag
                                                    className="w-2.5 h-2.5 text-brand"
                                                    aria-hidden="true"
                                                  />
                                                  <span>{st}</span>
                                                </span>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <p className="text-xs text-ink-muted italic">
                                    No topics in this section yet.
                                  </p>
                                )}
                              </div>
                            ))
                          ) : (
                            <div className="p-6 text-center text-xs text-ink-muted bg-surface border border-dashed border-line rounded-xl">
                              No curriculum sections yet. Add a section or upload a syllabus document.
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* VIEW 3: UPLOADED DOCUMENTS PRESERVATION LIBRARY */}
      {activeView === "documents" && (
        <>
          {documents.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No Academic Documents Uploaded Yet"
              description="Every uploaded PDF, DOCX, presentation, spreadsheet, or image is preserved here verbatim alongside page-wise extracted text and AI structuring history."
              action={
                <Button onClick={() => setActiveView("upload")}>
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Upload First Document</span>
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {documents.map((doc) => (
                <Card
                  key={doc.id}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <FileText className="w-4 h-4 text-brand flex-shrink-0" aria-hidden="true" />
                      <h3 className="text-sm font-semibold text-ink truncate">{doc.filename}</h3>
                      <Badge variant="neutral">{doc.fileExtension.toUpperCase()}</Badge>
                      <Badge
                        variant={
                          doc.processingStatus === "confirmed"
                            ? "success"
                            : doc.processingStatus === "failed"
                            ? "error"
                            : "warning"
                        }
                      >
                        {doc.processingStatus.replace(/_/g, " ")}
                      </Badge>
                      {doc.ocrUsed && <Badge variant="accent">OCR</Badge>}
                      {doc.aiMetadata?.processingMethod && (
                        <Badge variant="neutral">{doc.aiMetadata.processingMethod}</Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                      <span>{doc.pagesCount} page(s)</span>
                      <span>
                        {doc.fileSizeBytes >= 1024 * 1024
                          ? `${(doc.fileSizeBytes / (1024 * 1024)).toFixed(2)} MB`
                          : `${Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB`}
                      </span>
                      {doc.linkedSubjects.length > 0 && (
                        <span>
                          Linked:{" "}
                          <strong className="text-ink">
                            {doc.linkedSubjects.map((s) => s.name).join(", ")}
                          </strong>
                        </span>
                      )}
                    </div>

                    {doc.errorMessage && (
                      <p className="text-xs text-danger flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{doc.errorMessage}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleInspectDocument(doc.id)}
                      disabled={loadingInspect}
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View Raw Text</span>
                    </Button>

                    <a
                      href={`/api/academic-documents/${doc.id}?download=1`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-surface hover:bg-surface-secondary text-ink border border-line transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Original</span>
                    </a>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleRetryDocument(doc.id)}
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Re-extract</span>
                    </Button>

                    <button
                      type="button"
                      onClick={() => handleDeleteDocument(doc.id, doc.filename)}
                      aria-label={`Delete ${doc.filename}`}
                      className="p-1.5 rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* Manual Subject Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Academic Subject Manually"
        subtitle="Create a subject directly or populate its curriculum units later."
      >
        <form onSubmit={handleCreateManualSubject} className="space-y-4">
          {actionError && <Alert variant="error">{actionError}</Alert>}

          <div>
            <label htmlFor="manual-sub-name" className="block text-xs font-medium text-ink mb-1.5">
              Subject Name <span className="text-danger">*</span>
            </label>
            <Input
              id="manual-sub-name"
              type="text"
              value={newSubName}
              onChange={(e) => setNewSubName(e.target.value)}
              placeholder="e.g. Organic Chemistry, Constitutional Law, Financial Accounting"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="manual-sub-code" className="block text-xs font-medium text-ink mb-1.5">
                Course Code
              </label>
              <Input
                id="manual-sub-code"
                type="text"
                value={newSubCode}
                onChange={(e) => setNewSubCode(e.target.value)}
                placeholder="e.g. CHEM-201"
              />
            </div>
            <div>
              <label htmlFor="manual-sub-sem" className="block text-xs font-medium text-ink mb-1.5">
                Semester
              </label>
              <Input
                id="manual-sub-sem"
                type="text"
                value={newSubSemester}
                onChange={(e) => setNewSubSemester(e.target.value)}
                placeholder="e.g. Semester 3"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="manual-sub-prog" className="block text-xs font-medium text-ink mb-1.5">
                Programme
              </label>
              <Input
                id="manual-sub-prog"
                type="text"
                value={newSubProgramme}
                onChange={(e) => setNewSubProgramme(e.target.value)}
                placeholder="e.g. B.Sc. / MBBS / LLB / MBA"
              />
            </div>
            <div>
              <label htmlFor="manual-sub-cred" className="block text-xs font-medium text-ink mb-1.5">
                Credits
              </label>
              <Input
                id="manual-sub-cred"
                type="number"
                step="0.5"
                value={newSubCredits}
                onChange={(e) => setNewSubCredits(e.target.value)}
                placeholder="e.g. 4"
              />
            </div>
          </div>

          <div>
            <label htmlFor="manual-sub-desc" className="block text-xs font-medium text-ink mb-1.5">
              Description / Notes
            </label>
            <Textarea
              id="manual-sub-desc"
              rows={2}
              value={newSubDesc}
              onChange={(e) => setNewSubDesc(e.target.value)}
              placeholder="Optional course goals or notes..."
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="manual-sub-date" className="block text-xs font-medium text-ink mb-1.5">
                Exam Date
              </label>
              <Input
                id="manual-sub-date"
                type="date"
                value={newSubExamDate}
                onChange={(e) => setNewSubExamDate(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="manual-sub-mins" className="block text-xs font-medium text-ink mb-1.5">
                Daily Study (mins)
              </label>
              <Input
                id="manual-sub-mins"
                type="number"
                value={newSubStudyMins}
                onChange={(e) => setNewSubStudyMins(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="manual-sub-score" className="block text-xs font-medium text-ink mb-1.5">
                Target (%)
              </label>
              <Input
                id="manual-sub-score"
                type="number"
                value={newSubTarget}
                onChange={(e) => setNewSubTarget(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowAddModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submittingManual}>
              {submittingManual ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                "Create Subject"
              )}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Preserved Raw & Page-wise Document Inspector Modal */}
      <Modal
        isOpen={Boolean(inspectDoc)}
        onClose={() => setInspectDoc(null)}
        title={inspectDoc?.filename || "Preserved Document Content"}
        subtitle="Full verbatim extracted text and page-wise content preserved for source verification."
      >
        {inspectDoc && (
          <div className="space-y-3">
            {inspectDoc.pages && inspectDoc.pages.length > 1 && (
              <div className="flex flex-wrap gap-1.5 pb-2 border-b border-line">
                {inspectDoc.pages.map((p) => (
                  <button
                    key={p.pageNumber}
                    type="button"
                    onClick={() => setInspectPageNum(p.pageNumber)}
                    className={`px-2 py-1 rounded text-xs font-medium border cursor-pointer ${
                      inspectPageNum === p.pageNumber
                        ? "bg-brand text-white border-brand"
                        : "bg-surface-secondary text-ink-muted border-line hover:text-ink"
                    }`}
                  >
                    {p.label || `Page ${p.pageNumber}`}
                  </button>
                ))}
              </div>
            )}

            <pre className="max-h-96 overflow-y-auto whitespace-pre-wrap text-xs font-mono text-ink bg-surface-secondary p-3.5 rounded-xl border border-line">
              {inspectDoc.pages?.find((p) => p.pageNumber === inspectPageNum)?.text ||
                inspectDoc.rawText}
            </pre>

            <div className="flex justify-between items-center pt-1">
              <a
                href={`/api/academic-documents/${inspectDoc.id}?download=1`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Original File</span>
              </a>
              <Button size="sm" variant="outline" onClick={() => setInspectDoc(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
