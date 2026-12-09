"use client";

import { useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Award,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  FileText,
  GraduationCap,
  Layers,
  Plus,
  Tag,
  Trash2,
} from "lucide-react";
import type {
  AIMetadataSummary,
  AcademicSection,
  AcademicSubjectExtraction,
  DocumentPageSummary,
  InstitutionInfo,
} from "@/lib/documents/types";
import { Alert, Badge, Button, Input, Select, Textarea } from "@/components/ui/primitives";

interface ExistingSubject {
  id: string;
  name: string;
}

interface SyllabusReviewEditorProps {
  extractedSubjects: AcademicSubjectExtraction[];
  onChangeSubjects: (subjects: AcademicSubjectExtraction[]) => void;
  activeSubjectIndex: number;
  onChangeActiveSubjectIndex: (index: number) => void;
  subjectUpdateModes: Record<number, "replace" | "create_new">;
  onChangeUpdateModes: (modes: Record<number, "replace" | "create_new">) => void;
  existingSubjects: ExistingSubject[];
  onResetUpload: () => void;
  institution?: InstitutionInfo | null;
  pages?: DocumentPageSummary[];
  rawText?: string;
  warnings?: string[];
  aiMetadata?: AIMetadataSummary | null;
}

export default function SyllabusReviewEditor({
  extractedSubjects,
  onChangeSubjects,
  activeSubjectIndex,
  onChangeActiveSubjectIndex,
  subjectUpdateModes,
  onChangeUpdateModes,
  existingSubjects,
  onResetUpload,
  institution,
  pages = [],
  rawText = "",
  warnings = [],
  aiMetadata,
}: SyllabusReviewEditorProps) {
  const [showMetadataInputs, setShowMetadataInputs] = useState(false);
  const [showExamAndOutcomes, setShowExamAndOutcomes] = useState(false);
  const [showOriginalSource, setShowOriginalSource] = useState(false);
  const [selectedSourcePage, setSelectedSourcePage] = useState<number>(1);
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({});
  const [newSectionDraft, setNewSectionDraft] = useState("");
  const [addingSection, setAddingSection] = useState(false);
  const [topicDraftTarget, setTopicDraftTarget] = useState<number | null>(null);
  const [topicDraftName, setTopicDraftName] = useState("");
  const [subtopicDraftTarget, setSubtopicDraftTarget] = useState<{
    secIdx: number;
    topIdx: number;
  } | null>(null);
  const [subtopicDraftName, setSubtopicDraftName] = useState("");
  const [addingSemester, setAddingSemester] = useState(false);
  const [newSemesterDraft, setNewSemesterDraft] = useState("");
  const [customSemesters, setCustomSemesters] = useState<string[]>([]);

  const currentSubject = extractedSubjects[activeSubjectIndex] || extractedSubjects[0];
  if (!currentSubject) return null;

  const detectedSemesters = Array.from(
    new Set(
      [
        ...extractedSubjects.map((s) => s.semester),
        ...customSemesters,
      ].filter((x): x is string => Boolean(x && x.trim()))
    )
  );

  const topUniversity =
    currentSubject.institution?.universityName || institution?.universityName || "";
  const topProgramme = currentSubject.programme || institution?.programme || "";
  const topDepartment = currentSubject.department || institution?.department || "";
  const topRegulation =
    currentSubject.institution?.regulation || institution?.regulation || "";
  const topAcademicYear =
    currentSubject.academicYear || institution?.academicYear || "";

  const updateGlobalHierarchyField = (
    field: "programme" | "department" | "academicYear" | "universityName" | "regulation",
    value: string
  ) => {
    const val = value || null;
    const updated = extractedSubjects.map((s) => {
      if (field === "universityName" || field === "regulation") {
        return {
          ...s,
          institution: {
            ...(s.institution || institution || {}),
            [field]: val,
          },
        };
      }
      return { ...s, [field]: val };
    });
    onChangeSubjects(updated);
  };

  const handleCommitAddSemester = () => {
    const clean = newSemesterDraft.trim();
    if (!clean) return;
    if (!customSemesters.includes(clean)) {
      setCustomSemesters((prev) => [...prev, clean]);
    }
    updateSubjectField(activeSubjectIndex, "semester", clean);
    setNewSemesterDraft("");
    setAddingSemester(false);
  };

  const currentSections =
    currentSubject.sections && currentSubject.sections.length > 0
      ? currentSubject.sections
      : currentSubject.units || [];

  const currentSubjectMatch = existingSubjects.find(
    (es) => es.name.trim().toLowerCase() === currentSubject.name.trim().toLowerCase()
  );

  const hasEmptySections = currentSections.some((s) => s.topics.length === 0);

  const updateSubjectField = <K extends keyof AcademicSubjectExtraction>(
    index: number,
    field: K,
    value: AcademicSubjectExtraction[K]
  ) => {
    const updated = [...extractedSubjects];
    updated[index] = { ...updated[index], [field]: value };
    onChangeSubjects(updated);
  };

  const handleAddSubject = () => {
    const newSub: AcademicSubjectExtraction = {
      name: "New Subject",
      code: null,
      programme: extractedSubjects[0]?.programme || institution?.programme || null,
      department: extractedSubjects[0]?.department || institution?.department || null,
      degree: extractedSubjects[0]?.degree || institution?.degree || null,
      semester: extractedSubjects[0]?.semester || null,
      academicYear: extractedSubjects[0]?.academicYear || institution?.academicYear || null,
      credits: null,
      duration: null,
      description: null,
      objectives: [],
      outcomes: [],
      prerequisites: [],
      examInfo: null,
      references: [],
      practicalInfo: null,
      academicNotes: null,
      institution: institution || null,
      sections: [
        {
          name: "Unit 1",
          type: "unit",
          order: 1,
          topics: [{ name: "Topic 1", subtopics: [] }],
        },
      ],
      units: [],
    };
    newSub.units = newSub.sections;
    const updated = [...extractedSubjects, newSub];
    onChangeSubjects(updated);
    onChangeActiveSubjectIndex(updated.length - 1);
  };

  const handleRemoveSubject = (index: number) => {
    if (extractedSubjects.length <= 1) return;
    const updated = extractedSubjects.filter((_, idx) => idx !== index);
    onChangeSubjects(updated);
    onChangeActiveSubjectIndex(
      activeSubjectIndex >= updated.length ? updated.length - 1 : activeSubjectIndex
    );
  };

  const handleCommitAddSection = (subIdx: number) => {
    const name = newSectionDraft.trim();
    if (!name) return;
    const updated = [...extractedSubjects];
    const list = [...(updated[subIdx].sections || updated[subIdx].units || [])];
    const newSec: AcademicSection = {
      name,
      type: name.toLowerCase().includes("module")
        ? "module"
        : name.toLowerCase().includes("chapter")
        ? "chapter"
        : "unit",
      order: list.length + 1,
      topics: [],
    };
    list.push(newSec);
    updated[subIdx] = { ...updated[subIdx], sections: list, units: list };
    onChangeSubjects(updated);
    setNewSectionDraft("");
    setAddingSection(false);
  };

  const handleUpdateSectionName = (subIdx: number, secIdx: number, newName: string) => {
    const updated = [...extractedSubjects];
    const list = [...(updated[subIdx].sections || updated[subIdx].units || [])];
    list[secIdx] = { ...list[secIdx], name: newName };
    updated[subIdx] = { ...updated[subIdx], sections: list, units: list };
    onChangeSubjects(updated);
  };

  const handleDeleteSection = (subIdx: number, secIdx: number) => {
    const updated = [...extractedSubjects];
    const list = [...(updated[subIdx].sections || updated[subIdx].units || [])];
    list.splice(secIdx, 1);
    list.forEach((sec, idx) => {
      sec.order = idx + 1;
    });
    updated[subIdx] = { ...updated[subIdx], sections: list, units: list };
    onChangeSubjects(updated);
  };

  const moveSection = (subIdx: number, secIdx: number, direction: -1 | 1) => {
    const updated = [...extractedSubjects];
    const list = [...(updated[subIdx].sections || updated[subIdx].units || [])];
    const targetIdx = secIdx + direction;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    [list[secIdx], list[targetIdx]] = [list[targetIdx], list[secIdx]];
    list.forEach((sec, idx) => {
      sec.order = idx + 1;
    });
    updated[subIdx] = { ...updated[subIdx], sections: list, units: list };
    onChangeSubjects(updated);
  };

  const handleCommitAddTopic = (subIdx: number, secIdx: number) => {
    const name = topicDraftName.trim();
    if (!name) return;
    const updated = [...extractedSubjects];
    const list = [...(updated[subIdx].sections || updated[subIdx].units || [])];
    const topics = [...list[secIdx].topics, { name, subtopics: [], needsVerification: false }];
    list[secIdx] = { ...list[secIdx], topics };
    updated[subIdx] = { ...updated[subIdx], sections: list, units: list };
    onChangeSubjects(updated);
    setTopicDraftName("");
    setTopicDraftTarget(null);
  };

  const handleUpdateTopicName = (
    subIdx: number,
    secIdx: number,
    topIdx: number,
    newName: string
  ) => {
    const updated = [...extractedSubjects];
    const list = [...(updated[subIdx].sections || updated[subIdx].units || [])];
    const topics = [...list[secIdx].topics];
    topics[topIdx] = { ...topics[topIdx], name: newName, needsVerification: false };
    list[secIdx] = { ...list[secIdx], topics };
    updated[subIdx] = { ...updated[subIdx], sections: list, units: list };
    onChangeSubjects(updated);
  };

  const handleDeleteTopic = (subIdx: number, secIdx: number, topIdx: number) => {
    const updated = [...extractedSubjects];
    const list = [...(updated[subIdx].sections || updated[subIdx].units || [])];
    const topics = [...list[secIdx].topics];
    topics.splice(topIdx, 1);
    list[secIdx] = { ...list[secIdx], topics };
    updated[subIdx] = { ...updated[subIdx], sections: list, units: list };
    onChangeSubjects(updated);
  };

  const moveTopic = (subIdx: number, secIdx: number, topIdx: number, direction: -1 | 1) => {
    const updated = [...extractedSubjects];
    const list = [...(updated[subIdx].sections || updated[subIdx].units || [])];
    const topics = [...list[secIdx].topics];
    const targetIdx = topIdx + direction;
    if (targetIdx < 0 || targetIdx >= topics.length) return;
    [topics[topIdx], topics[targetIdx]] = [topics[targetIdx], topics[topIdx]];
    list[secIdx] = { ...list[secIdx], topics };
    updated[subIdx] = { ...updated[subIdx], sections: list, units: list };
    onChangeSubjects(updated);
  };

  const handleCommitAddSubtopic = (subIdx: number, secIdx: number, topIdx: number) => {
    const name = subtopicDraftName.trim();
    if (!name) return;
    const updated = [...extractedSubjects];
    const list = [...(updated[subIdx].sections || updated[subIdx].units || [])];
    const topics = [...list[secIdx].topics];
    const currentSubs = topics[topIdx].subtopics || [];
    topics[topIdx] = { ...topics[topIdx], subtopics: [...currentSubs, name] };
    list[secIdx] = { ...list[secIdx], topics };
    updated[subIdx] = { ...updated[subIdx], sections: list, units: list };
    onChangeSubjects(updated);
    setSubtopicDraftName("");
    setSubtopicDraftTarget(null);
  };

  const handleDeleteSubtopic = (
    subIdx: number,
    secIdx: number,
    topIdx: number,
    subtopIdx: number
  ) => {
    const updated = [...extractedSubjects];
    const list = [...(updated[subIdx].sections || updated[subIdx].units || [])];
    const topics = [...list[secIdx].topics];
    const currentSubs = [...(topics[topIdx].subtopics || [])];
    currentSubs.splice(subtopIdx, 1);
    topics[topIdx] = { ...topics[topIdx], subtopics: currentSubs };
    list[secIdx] = { ...list[secIdx], topics };
    updated[subIdx] = { ...updated[subIdx], sections: list, units: list };
    onChangeSubjects(updated);
  };

  const totalSectionsCount = extractedSubjects.reduce(
    (acc, s) => acc + (s.sections || s.units || []).length,
    0
  );

  const activeSourcePageObj =
    pages.find((p) => p.pageNumber === selectedSourcePage) || pages[0] || null;

  const availabilityLabel =
    aiMetadata?.aiAvailability === "gemini_active"
      ? "Gemini Active"
      : aiMetadata?.aiAvailability === "openai_fallback"
      ? "OpenAI Fallback Active"
      : aiMetadata?.aiAvailability === "local_fallback"
      ? "AI Unavailable (Built-in Engine)"
      : "Built-in Analysis Engine";

  const availabilityVariant =
    aiMetadata?.aiAvailability === "gemini_active" ||
    aiMetadata?.aiAvailability === "openai_fallback"
      ? "success"
      : "neutral";

  return (
    <div className="space-y-5">
      {/* Friendly Provider Notice when External AI is Unavailable */}
      {aiMetadata?.friendlyNotice && (
        <Alert variant="info" title="Document Analysis Notice">
          {aiMetadata.friendlyNotice}
        </Alert>
      )}

      {/* Extraction Status, Method, AI Availability & Counts */}
      <div className="p-4 rounded-xl bg-surface-secondary border border-line flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="success">Ready for review</Badge>
          <Badge variant={availabilityVariant}>{availabilityLabel}</Badge>
          <span className="text-ink-muted">
            Method:{" "}
            <strong className="text-ink">
              {aiMetadata?.processingMethod || "Built-in Local Document Analysis"}
            </strong>
          </span>
          <span className="text-ink-muted">
            &middot; <strong className="text-ink">{extractedSubjects.length}</strong> subject(s),{" "}
            <strong className="text-ink">{totalSectionsCount}</strong> section(s)
          </span>
        </div>

        <div className="flex items-center gap-3">
          {(rawText || pages.length > 0) && (
            <button
              type="button"
              onClick={() => setShowOriginalSource((p) => !p)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showOriginalSource ? "Hide Source Text" : "View Original Source"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onResetUpload}
            className="text-xs font-semibold text-ink-muted hover:text-ink hover:underline cursor-pointer"
          >
            Go Back &amp; Upload Another
          </button>
        </div>
      </div>

      {warnings.length > 0 && (
        <Alert variant="warning" title="Extraction Notices">
          <ul className="list-disc pl-4 space-y-0.5 text-xs">
            {warnings.slice(0, 5).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </Alert>
      )}

      {hasEmptySections && (
        <Alert variant="warning">
          One or more sections have 0 topics. Add topics or remove empty sections before saving.
        </Alert>
      )}

      {/* Top-Level Academic Information Card (Hierarchy Root: University -> Programme -> Department -> Semester) */}
      <div className="p-4 sm:p-5 rounded-xl bg-surface-secondary/70 border border-line space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
            <span>Academic Information</span>
          </h4>
          <button
            type="button"
            onClick={() => setAddingSemester((p) => !p)}
            className="text-xs font-medium text-brand hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            <span>Add Semester</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">University</label>
            <Input
              type="text"
              value={topUniversity}
              onChange={(e) => updateGlobalHierarchyField("universityName", e.target.value)}
              placeholder="Not specified"
              className="text-xs py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">Programme</label>
            <Input
              type="text"
              value={topProgramme}
              onChange={(e) => updateGlobalHierarchyField("programme", e.target.value)}
              placeholder="e.g. B.Tech, B.Sc, MBA"
              className="text-xs py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">Department</label>
            <Input
              type="text"
              value={topDepartment}
              onChange={(e) => updateGlobalHierarchyField("department", e.target.value)}
              placeholder="e.g. Computer Science & Eng."
              className="text-xs py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">Regulation</label>
            <Input
              type="text"
              value={topRegulation}
              onChange={(e) => updateGlobalHierarchyField("regulation", e.target.value)}
              placeholder="Not specified"
              className="text-xs py-1.5"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-ink-muted mb-1">Academic Year</label>
            <Input
              type="text"
              value={topAcademicYear}
              onChange={(e) => updateGlobalHierarchyField("academicYear", e.target.value)}
              placeholder="Not specified"
              className="text-xs py-1.5"
            />
          </div>
        </div>

        {addingSemester && (
          <div className="flex items-center gap-2 pt-1">
            <Input
              type="text"
              value={newSemesterDraft}
              onChange={(e) => setNewSemesterDraft(e.target.value)}
              placeholder="e.g. Semester 4"
              className="text-xs py-1.5 max-w-xs"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleCommitAddSemester();
                }
              }}
            />
            <Button type="button" size="sm" onClick={handleCommitAddSemester}>
              Add
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setAddingSemester(false)}>
              Cancel
            </Button>
          </div>
        )}

        {detectedSemesters.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
            <span className="text-ink-muted mr-1">Semesters Detected:</span>
            {detectedSemesters.map((sem) => (
              <Badge key={sem} variant="accent">
                {sem}
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible Original Source Viewer */}
      {showOriginalSource && (rawText || pages.length > 0) && (
        <div className="p-4 rounded-xl bg-surface border border-line space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line">
            <div className="flex items-center gap-2 text-xs font-semibold text-ink">
              <FileText className="w-4 h-4 text-brand" aria-hidden="true" />
              <span>Original Extracted Document Content (Preserved Verbatim)</span>
            </div>
            {pages.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {pages.map((p) => (
                  <button
                    key={p.pageNumber}
                    type="button"
                    onClick={() => setSelectedSourcePage(p.pageNumber)}
                    className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer border ${
                      selectedSourcePage === p.pageNumber
                        ? "bg-brand text-white border-brand"
                        : "bg-surface-secondary text-ink-muted border-line hover:text-ink"
                    }`}
                  >
                    {p.label || `Page ${p.pageNumber}`}
                  </button>
                ))}
              </div>
            )}
          </div>
          <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed font-mono text-ink bg-surface-secondary p-3.5 rounded-lg border border-line">
            {activeSourcePageObj?.text || rawText}
          </pre>
        </div>
      )}

      {/* Subjects Detected Overview Grid */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Subjects Detected ({extractedSubjects.length})
          </h4>
          <Button type="button" variant="outline" size="sm" onClick={handleAddSubject}>
            <Plus className="w-3 h-3" aria-hidden="true" />
            <span>Add Subject</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {extractedSubjects.map((sub, idx) => {
            const active = activeSubjectIndex === idx;
            const secCount = (sub.sections || sub.units || []).length;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onChangeActiveSubjectIndex(idx)}
                className={`p-3 rounded-xl text-left transition-colors cursor-pointer border space-y-1.5 ${
                  active
                    ? "bg-brand-soft/60 border-brand text-ink"
                    : "bg-surface border-line hover:bg-surface-secondary text-ink"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold leading-snug line-clamp-2">
                    {sub.name || `Subject ${idx + 1}`}
                  </span>
                  {sub.needsVerification && <Badge variant="warning">Verify</Badge>}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
                  <Badge variant={sub.code ? "accent" : "neutral"}>
                    {sub.code || "Code: Not specified"}
                  </Badge>
                  {sub.semester && <Badge variant="neutral">{sub.semester}</Badge>}
                  <span>
                    {secCount} unit{secCount === 1 ? "" : "s"}
                  </span>
                  {sub.credits !== null && sub.credits !== undefined && (
                    <span>&middot; {sub.credits} Cr</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Subject Workspace */}
      <div className="p-4 sm:p-5 rounded-xl bg-surface-secondary/60 border border-line space-y-4">
        {currentSubjectMatch && (
          <div className="p-3.5 rounded-xl bg-warning-soft border border-warning/30 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-ink">
              <AlertCircle className="w-4 h-4 text-warning flex-shrink-0" aria-hidden="true" />
              <span>
                Existing subject detected: <strong>&ldquo;{currentSubjectMatch.name}&rdquo;</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="collision-action" className="text-xs font-medium text-ink-muted">
                Action:
              </label>
              <Select
                id="collision-action"
                value={subjectUpdateModes[activeSubjectIndex] || "replace"}
                onChange={(e) =>
                  onChangeUpdateModes({
                    ...subjectUpdateModes,
                    [activeSubjectIndex]: e.target.value as "replace" | "create_new",
                  })
                }
                className="w-auto py-1 text-xs"
              >
                <option value="replace">Update Existing Syllabus</option>
                <option value="create_new">Create as New Subject</option>
              </Select>
            </div>
          </div>
        )}

        {/* Primary Subject Metadata */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold uppercase text-ink-muted mb-1">
              Subject / Course Name
            </label>
            <Input
              type="text"
              value={currentSubject.name}
              onChange={(e) => updateSubjectField(activeSubjectIndex, "name", e.target.value)}
              className="font-semibold py-2"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-ink-muted mb-1">
              Course Code
            </label>
            <Input
              type="text"
              value={currentSubject.code || ""}
              onChange={(e) =>
                updateSubjectField(activeSubjectIndex, "code", e.target.value || null)
              }
              placeholder="Not specified"
              className="py-2"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase text-ink-muted mb-1">
              Semester
            </label>
            <Input
              type="text"
              value={currentSubject.semester || ""}
              onChange={(e) =>
                updateSubjectField(activeSubjectIndex, "semester", e.target.value || null)
              }
              placeholder="Not specified"
              className="py-2"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setShowMetadataInputs((prev) => !prev)}
              className="text-xs font-medium text-brand hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showMetadataInputs ? "Hide Academic Metadata" : "Edit Academic Metadata"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowExamAndOutcomes((prev) => !prev)}
              className="text-xs font-medium text-brand hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {showExamAndOutcomes
                  ? "Hide Outcomes, Exam & References"
                  : `Outcomes (${currentSubject.outcomes?.length || 0}), Exam & References`}
              </span>
            </button>
          </div>

          {extractedSubjects.length > 1 && (
            <button
              type="button"
              onClick={() => handleRemoveSubject(activeSubjectIndex)}
              className="text-xs font-medium text-danger hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Remove Subject</span>
            </button>
          )}
        </div>

        {showMetadataInputs && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-surface border border-line">
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Programme / Degree</label>
              <Input
                type="text"
                value={currentSubject.programme || ""}
                onChange={(e) =>
                  updateSubjectField(activeSubjectIndex, "programme", e.target.value || null)
                }
                placeholder="Not specified"
                className="text-xs py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Department</label>
              <Input
                type="text"
                value={currentSubject.department || ""}
                onChange={(e) =>
                  updateSubjectField(activeSubjectIndex, "department", e.target.value || null)
                }
                placeholder="Not specified"
                className="text-xs py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] text-ink-muted mb-1">Credits</label>
              <Input
                type="number"
                step="0.5"
                value={currentSubject.credits ?? ""}
                onChange={(e) =>
                  updateSubjectField(
                    activeSubjectIndex,
                    "credits",
                    e.target.value ? parseFloat(e.target.value) : null
                  )
                }
                placeholder="Not specified"
                className="text-xs py-1.5"
              />
            </div>
          </div>
        )}

        {showExamAndOutcomes && (
          <div className="p-4 rounded-xl bg-surface border border-line space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-ink-muted mb-1">Max Marks</label>
                <Input
                  type="text"
                  value={currentSubject.examInfo?.maxMarks || ""}
                  onChange={(e) =>
                    updateSubjectField(activeSubjectIndex, "examInfo", {
                      ...(currentSubject.examInfo || {}),
                      maxMarks: e.target.value || null,
                    })
                  }
                  placeholder="Not specified"
                  className="text-xs py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-muted mb-1">Internal / CIE</label>
                <Input
                  type="text"
                  value={currentSubject.examInfo?.internalMarks || ""}
                  onChange={(e) =>
                    updateSubjectField(activeSubjectIndex, "examInfo", {
                      ...(currentSubject.examInfo || {}),
                      internalMarks: e.target.value || null,
                    })
                  }
                  placeholder="Not specified"
                  className="text-xs py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-muted mb-1">External / SEE</label>
                <Input
                  type="text"
                  value={currentSubject.examInfo?.externalMarks || ""}
                  onChange={(e) =>
                    updateSubjectField(activeSubjectIndex, "examInfo", {
                      ...(currentSubject.examInfo || {}),
                      externalMarks: e.target.value || null,
                    })
                  }
                  placeholder="Not specified"
                  className="text-xs py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-ink-muted mb-1">Exam Duration</label>
                <Input
                  type="text"
                  value={currentSubject.examInfo?.examDuration || ""}
                  onChange={(e) =>
                    updateSubjectField(activeSubjectIndex, "examInfo", {
                      ...(currentSubject.examInfo || {}),
                      examDuration: e.target.value || null,
                    })
                  }
                  placeholder="Not specified"
                  className="text-xs py-1.5"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-ink-muted mb-1">
                Learning Outcomes (one per line)
              </label>
              <Textarea
                rows={3}
                value={(currentSubject.outcomes || []).join("\n")}
                onChange={(e) =>
                  updateSubjectField(
                    activeSubjectIndex,
                    "outcomes",
                    e.target.value
                      .split(/\r?\n/)
                      .map((l) => l.trim())
                      .filter(Boolean)
                  )
                }
                placeholder="No learning outcomes specified in document"
                className="text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] text-ink-muted mb-1">
                Recommended Books &amp; References (one per line)
              </label>
              <Textarea
                rows={2}
                value={(currentSubject.references || []).join("\n")}
                onChange={(e) =>
                  updateSubjectField(
                    activeSubjectIndex,
                    "references",
                    e.target.value
                      .split(/\r?\n/)
                      .map((l) => l.trim())
                      .filter(Boolean)
                  )
                }
                placeholder="No references specified in document"
                className="text-xs"
              />
            </div>
          </div>
        )}

        {/* Sections List */}
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-brand" aria-hidden="true" />
              <span>Curriculum Sections ({currentSections.length})</span>
            </h4>
            <button
              type="button"
              onClick={() => setAddingSection((p) => !p)}
              className="text-xs text-brand hover:underline font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Section</span>
            </button>
          </div>

          {addingSection && (
            <div className="p-3 rounded-xl bg-surface border border-line flex items-center gap-2">
              <Input
                type="text"
                value={newSectionDraft}
                onChange={(e) => setNewSectionDraft(e.target.value)}
                placeholder="e.g. Module 4: Clinical Pharmacology"
                className="text-xs py-1.5"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleCommitAddSection(activeSubjectIndex);
                  }
                }}
              />
              <Button size="sm" onClick={() => handleCommitAddSection(activeSubjectIndex)}>
                Add
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setAddingSection(false);
                  setNewSectionDraft("");
                }}
              >
                Cancel
              </Button>
            </div>
          )}

          {currentSections.length === 0 ? (
            <div className="p-6 text-center text-xs text-ink-muted border border-dashed border-line rounded-xl bg-surface">
              No sections found. Add a section to build this subject&apos;s structure.
            </div>
          ) : (
            currentSections.map((sec, secIdx) => {
              const isCollapsed = Boolean(collapsedSections[secIdx]);
              return (
                <div key={secIdx} className="p-4 rounded-xl bg-surface border border-line space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-line">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          setCollapsedSections((p) => ({ ...p, [secIdx]: !p[secIdx] }))
                        }
                        aria-label={isCollapsed ? "Expand section" : "Collapse section"}
                        className="p-0.5 text-ink-muted hover:text-ink cursor-pointer"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </button>

                      <Badge variant="accent">{sec.type || "section"}</Badge>

                      <input
                        type="text"
                        value={sec.name}
                        onChange={(e) =>
                          handleUpdateSectionName(activeSubjectIndex, secIdx, e.target.value)
                        }
                        aria-label={`Section ${secIdx + 1} title`}
                        className="text-sm font-semibold text-ink bg-transparent border-b border-transparent hover:border-line focus:border-brand outline-none py-0.5 flex-1 min-w-[140px]"
                      />

                      {sec.sourceRef?.pageNumber && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSourcePage(sec.sourceRef?.pageNumber || 1);
                            setShowOriginalSource(true);
                          }}
                          title="View source page"
                          className="text-[11px] px-1.5 py-0.5 rounded bg-surface-secondary text-ink-muted hover:text-brand border border-line cursor-pointer"
                        >
                          p.{sec.sourceRef.pageNumber}
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveSection(activeSubjectIndex, secIdx, -1)}
                        disabled={secIdx === 0}
                        className="p-1 text-ink-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                        title="Move Section Up"
                        aria-label="Move section up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(activeSubjectIndex, secIdx, 1)}
                        disabled={secIdx === currentSections.length - 1}
                        className="p-1 text-ink-muted hover:text-ink disabled:opacity-30 cursor-pointer"
                        title="Move Section Down"
                        aria-label="Move section down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTopicDraftTarget(secIdx);
                          setTopicDraftName("");
                        }}
                        className="text-xs text-brand hover:underline font-medium inline-flex items-center gap-1 ml-2 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        <span>Add Topic</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSection(activeSubjectIndex, secIdx)}
                        className="p-1 text-ink-muted hover:text-danger cursor-pointer ml-1"
                        title="Delete Section"
                        aria-label="Delete section"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {!isCollapsed && (
                    <div className="space-y-2">
                      {topicDraftTarget === secIdx && (
                        <div className="p-2.5 rounded-lg bg-surface-secondary border border-line flex items-center gap-2">
                          <Input
                            type="text"
                            value={topicDraftName}
                            onChange={(e) => setTopicDraftName(e.target.value)}
                            placeholder="Enter topic title..."
                            className="text-xs py-1.5"
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleCommitAddTopic(activeSubjectIndex, secIdx);
                              }
                            }}
                          />
                          <Button
                            size="sm"
                            onClick={() => handleCommitAddTopic(activeSubjectIndex, secIdx)}
                          >
                            Add
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setTopicDraftTarget(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      )}

                      {sec.topics.length === 0 ? (
                        <Alert variant="warning">
                          No topics in this section yet. Click &ldquo;Add Topic&rdquo; above.
                        </Alert>
                      ) : (
                        sec.topics.map((t, tIdx) => (
                          <div
                            key={tIdx}
                            className={`p-2.5 rounded-lg bg-surface-secondary border space-y-1.5 ${
                              t.needsVerification ? "border-warning/60" : "border-line"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 flex-1 min-w-0">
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
                                  aria-label={`Topic ${tIdx + 1}`}
                                  className="text-xs font-medium text-ink bg-transparent border-none outline-none flex-1 min-w-0"
                                />
                                {t.needsVerification ? (
                                  <Badge variant="warning">Verify</Badge>
                                ) : (
                                  <CheckCircle2
                                    className="w-3.5 h-3.5 text-success flex-shrink-0 opacity-70"
                                    aria-hidden="true"
                                  />
                                )}
                                {t.sourceRef?.pageNumber && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedSourcePage(t.sourceRef?.pageNumber || 1);
                                      setShowOriginalSource(true);
                                    }}
                                    className="text-[10px] text-ink-muted hover:text-brand px-1 rounded border border-line cursor-pointer flex-shrink-0"
                                    title={t.sourceRef.originalText || "View source text"}
                                  >
                                    p.{t.sourceRef.pageNumber}
                                  </button>
                                )}
                              </div>

                              <div className="flex items-center gap-1 flex-shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSubtopicDraftTarget({ secIdx, topIdx: tIdx });
                                    setSubtopicDraftName("");
                                  }}
                                  className="text-[11px] text-brand hover:underline font-medium px-1.5 py-0.5 rounded hover:bg-surface cursor-pointer"
                                >
                                  + Subtopic
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveTopic(activeSubjectIndex, secIdx, tIdx, -1)}
                                  disabled={tIdx === 0}
                                  className="p-0.5 text-ink-muted hover:text-ink disabled:opacity-25 cursor-pointer"
                                  title="Move Topic Up"
                                  aria-label="Move topic up"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => moveTopic(activeSubjectIndex, secIdx, tIdx, 1)}
                                  disabled={tIdx === sec.topics.length - 1}
                                  className="p-0.5 text-ink-muted hover:text-ink disabled:opacity-25 cursor-pointer"
                                  title="Move Topic Down"
                                  aria-label="Move topic down"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteTopic(activeSubjectIndex, secIdx, tIdx)
                                  }
                                  className="p-0.5 text-ink-muted hover:text-danger cursor-pointer"
                                  title="Delete Topic"
                                  aria-label="Delete topic"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            {subtopicDraftTarget?.secIdx === secIdx &&
                              subtopicDraftTarget?.topIdx === tIdx && (
                                <div className="flex items-center gap-2 pt-1">
                                  <Input
                                    type="text"
                                    value={subtopicDraftName}
                                    onChange={(e) => setSubtopicDraftName(e.target.value)}
                                    placeholder="Subtopic name..."
                                    className="text-[11px] py-1"
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleCommitAddSubtopic(activeSubjectIndex, secIdx, tIdx);
                                      }
                                    }}
                                  />
                                  <Button
                                    size="sm"
                                    onClick={() =>
                                      handleCommitAddSubtopic(activeSubjectIndex, secIdx, tIdx)
                                    }
                                  >
                                    Add
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setSubtopicDraftTarget(null)}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              )}

                            {t.subtopics && t.subtopics.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {t.subtopics.map((st, stIdx) => (
                                  <span
                                    key={stIdx}
                                    className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-surface text-ink border border-line"
                                  >
                                    <Tag className="w-2.5 h-2.5 text-brand" aria-hidden="true" />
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
                                      aria-label={`Remove subtopic ${st}`}
                                      className="text-ink-muted hover:text-danger ml-0.5 cursor-pointer"
                                    >
                                      &times;
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
