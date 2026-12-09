/**
 * Multi-Layer Academic Document Analyzer for PrepAI (10-Step Pipeline):
 * 1-2. Whole-Document Metadata & Hierarchy Pre-Scan (University, Institution, Programme, Department, Regulation, Academic Year, Semesters)
 * 3-4. Full-Document Subject Catalog & Code Discovery (tables, prefixed headers, 2-line code+name pairs, standalone headings before units)
 * 5-7. Subject-Wise Unit Grouping & Topic/Subtopic Extraction (never assigns all units to a Programme/Department or first subject)
 * 8. Subject-Scoped Objectives, Learning Outcomes, Exam Pattern & Reference Extraction
 * 9. Multi-Provider AI Semantic Classification + Post-AI Classification Validator
 * 10. Source Provenance, Confidence Scoring & Hierarchy Consistency Check
 */

import {
  AIProviderCallError,
  callGeminiContent,
} from "@/lib/ai/provider";
import {
  classifyAcademicLine,
  isProgrammeOrDepartmentText,
  parseRomanOrInt,
} from "./classifier";
import type {
  AIAvailabilityStatus,
  AIMetadataSummary,
  AcademicSection,
  AcademicSubjectExtraction,
  AcademicTopic,
  AnalyzedAcademicDocument,
  DocumentPageSummary,
  ExaminationInfo,
  InstitutionInfo,
  ProcessingMethodLabel,
  SectionType,
  SourceReference,
} from "./types";

interface IndexedLine {
  text: string;
  raw: string;
  pageNumber: number;
}

interface CatalogSubjectEntry {
  name: string;
  code: string | null;
  credits: number | null;
  semester: string | null;
  department: string | null;
  programme: string | null;
  lineIndex: number;
}

const SECTION_TYPE_KEYWORDS: { type: SectionType; pattern: RegExp }[] = [
  { type: "module", pattern: /\bmodules?\b/i },
  { type: "chapter", pattern: /\bchapters?\b/i },
  { type: "unit", pattern: /\bunits?\b/i },
  { type: "part", pattern: /\bparts?\b/i },
  { type: "block", pattern: /\bblocks?\b/i },
  { type: "theme", pattern: /\bthemes?\b/i },
  { type: "week", pattern: /\bweeks?\b/i },
  { type: "laboratory", pattern: /\blaborator(?:y|ies)\b|\blab\b/i },
  { type: "practical", pattern: /\bpracticals?\b/i },
  { type: "section", pattern: /\bsections?\b/i },
];

export function inferSectionType(name: string, explicitType?: unknown): SectionType {
  if (typeof explicitType === "string") {
    const t = explicitType.trim().toLowerCase() as SectionType;
    const allowed: SectionType[] = [
      "unit",
      "module",
      "chapter",
      "section",
      "part",
      "block",
      "theme",
      "week",
      "practical",
      "laboratory",
      "other",
    ];
    if (allowed.includes(t)) return t;
  }
  for (const entry of SECTION_TYPE_KEYWORDS) {
    if (entry.pattern.test(name)) return entry.type;
  }
  return "unit";
}

function buildIndexedLines(rawText: string, pages?: DocumentPageSummary[]): IndexedLine[] {
  const lines: IndexedLine[] = [];
  if (pages && pages.length > 0) {
    for (const p of pages) {
      const split = (p.text || "").split(/\r?\n/);
      for (const raw of split) {
        const trimmed = raw.trim();
        if (!trimmed) continue;
        if (/^--\s*\d+\s*(?:of\s*\d+)?\s*--$/i.test(trimmed)) continue;
        if (/^page\s+\d+(?:\s+of\s+\d+)?$/i.test(trimmed)) continue;
        lines.push({ text: trimmed, raw, pageNumber: p.pageNumber });
      }
    }
  }

  if (lines.length === 0) {
    for (const raw of rawText.split(/\r?\n/)) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      if (/^--\s*\d+\s*(?:of\s*\d+)?\s*--$/i.test(trimmed)) continue;
      if (/^page\s+\d+(?:\s+of\s+\d+)?$/i.test(trimmed)) continue;
      lines.push({ text: trimmed, raw, pageNumber: 1 });
    }
  }

  return lines;
}

function splitOutsideParens(input: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === "(" || ch === "[") depth++;
    else if ((ch === ")" || ch === "]") && depth > 0) depth--;
    else if (ch === "," && depth === 0) {
      const slice = input.slice(start, i).trim();
      if (slice) parts.push(slice);
      start = i + 1;
    }
  }
  const tail = input.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function parseCurriculumPhraseToTopics(
  phrase: string,
  baseRef: SourceReference
): AcademicTopic[] {
  const cleaned = phrase.replace(/\.+$/, "").trim();
  if (!cleaned) return [];

  const semicolonClauses = cleaned
    .split(/\s*;\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);

  const clauses = semicolonClauses.length > 1 ? semicolonClauses : [cleaned];
  const topics: AcademicTopic[] = [];

  for (const clause of clauses) {
    const colonMatch = clause.match(/^([^:]{3,75}):\s+(.+)$/);
    if (colonMatch) {
      const title = colonMatch[1].trim();
      const rest = colonMatch[2].trim();
      const subItems = splitOutsideParens(rest).filter((s) => s.length > 1);
      topics.push({
        name: title,
        subtopics: subItems.length > 1 ? subItems : [],
        description: subItems.length <= 1 ? rest : null,
        sourcePage: baseRef.pageNumber ?? null,
        confidence: 0.85,
        sourceRef: baseRef,
      });
      continue;
    }

    const commaParts = splitOutsideParens(clause);
    if (clause.length > 110 && commaParts.length >= 3) {
      for (const part of commaParts) {
        if (part.length > 2) {
          topics.push({
            name: part,
            subtopics: [],
            sourcePage: baseRef.pageNumber ?? null,
            confidence: 0.78,
            sourceRef: baseRef,
          });
        }
      }
    } else if (commaParts.length >= 2 && clause.length <= 140) {
      topics.push({
        name: clause,
        subtopics: [],
        sourcePage: baseRef.pageNumber ?? null,
        confidence: 0.82,
        sourceRef: baseRef,
      });
    } else {
      topics.push({
        name: clause.slice(0, 180),
        subtopics: [],
        sourcePage: baseRef.pageNumber ?? null,
        confidence: clause.length > 180 ? 0.7 : 0.82,
        needsVerification: clause.length > 180,
        sourceRef: baseRef,
      });
    }
  }

  return topics;
}

function isMetadataLine(line: string): boolean {
  return /^(?:university|college|institute|institution|regulation|scheme|programme|program|degree|department|dept\.?|faculty|branch|semester|sem|credits?|credit\s*hours?|academic\s*year|session|prerequisites?|pre-requisites?|max(?:imum)?\s*marks|total\s*marks|internal|external|cie|see|exam(?:ination)?\s*duration|lecture\s*hours?|practical\s*hours?|lab\s*hours?|l\s*[-/]\s*t\s*[-/]\s*p|course\s*type)\s*[:\-–]/i.test(
    line
  );
}

function looksLikeCandidateSubjectHeading(text: string): boolean {
  const clean = text.replace(/^[#\*\-\d\.\)\s]+/, "").trim();
  if (clean.length < 3 || clean.length > 115) return false;
  if (clean.includes("|") || clean.endsWith(".") || clean.includes(";")) return false;
  if (/^[\*\-•\u2022]/.test(text.trim())) return false;
  if (isMetadataLine(clean)) return false;
  const cls = classifyAcademicLine(clean);
  if (cls.kind !== "other" && cls.kind !== "subject_explicit" && cls.kind !== "subject_with_code") {
    return false;
  }
  if (isProgrammeOrDepartmentText(clean)) return false;
  return true;
}

/**
 * Steps 1-4 Whole-Document Pre-Scan:
 * Discovers Institution, Programmes, Departments, Semesters, and a full-document Subject Catalog
 * BEFORE grouping any units!
 */
function preScanDocumentContext(lines: IndexedLine[]): {
  institution: InstitutionInfo;
  programmes: string[];
  departments: string[];
  semesters: string[];
  catalog: CatalogSubjectEntry[];
  subjectLineIndices: Map<number, CatalogSubjectEntry>;
} {
  const institution: InstitutionInfo = {};
  const programmes = new Set<string>();
  const departments = new Set<string>();
  const semesters = new Set<string>();
  const catalog: CatalogSubjectEntry[] = [];
  const subjectLineIndices = new Map<number, CatalogSubjectEntry>();

  let activeProgramme: string | null = null;
  let activeDepartment: string | null = null;
  let activeSemester: string | null = null;
  let pendingCode: string | null = null;

  const registerCatalog = (entry: CatalogSubjectEntry) => {
    const cleanName = entry.name.replace(/^[#\*\-•\s]+/, "").trim();
    if (!cleanName || isProgrammeOrDepartmentText(cleanName)) return;
    const norm = { ...entry, name: cleanName };
    const existing = catalog.find(
      (c) =>
        (norm.code && c.code && c.code.toLowerCase() === norm.code.toLowerCase()) ||
        (c.name.toLowerCase() === cleanName.toLowerCase() &&
          (c.semester || "") === (norm.semester || ""))
    );
    if (!existing) {
      catalog.push(norm);
    } else {
      existing.code = existing.code || norm.code;
      existing.credits = existing.credits ?? norm.credits;
      existing.semester = existing.semester || norm.semester;
      existing.department = existing.department || norm.department;
      existing.programme = existing.programme || norm.programme;
    }
    subjectLineIndices.set(norm.lineIndex, existing || norm);
  };

  for (let i = 0; i < lines.length; i++) {
    const text = lines[i].text.replace(/^\*{1,2}(.*?)\*{1,2}:?/, "$1:").trim();
    const cls = classifyAcademicLine(text);

    if (cls.kind === "university" && cls.universityName && !institution.universityName) {
      institution.universityName = cls.universityName;
      continue;
    }
    if (cls.kind === "institution" && cls.institutionName && !institution.institutionName) {
      institution.institutionName = cls.institutionName;
      institution.collegeName = cls.institutionName;
      continue;
    }
    if (cls.kind === "regulation" && cls.regulation && !institution.regulation) {
      institution.regulation = cls.regulation;
      continue;
    }
    if (cls.kind === "academic_year" && cls.academicYear && !institution.academicYear) {
      institution.academicYear = cls.academicYear;
      continue;
    }
    if (cls.kind === "programme_and_department") {
      if (cls.programme) {
        activeProgramme = cls.programme;
        programmes.add(cls.programme);
        if (!institution.programme) institution.programme = cls.programme;
        if (!institution.degree && cls.degree) institution.degree = cls.degree;
      }
      if (cls.department) {
        activeDepartment = cls.department;
        departments.add(cls.department);
        if (!institution.department) institution.department = cls.department;
      }
      pendingCode = null;
      continue;
    }
    if (cls.kind === "programme" && cls.programme) {
      activeProgramme = cls.programme;
      programmes.add(cls.programme);
      if (!institution.programme) institution.programme = cls.programme;
      if (!institution.degree && cls.degree) institution.degree = cls.degree;
      pendingCode = null;
      continue;
    }
    if (cls.kind === "department" && cls.department) {
      activeDepartment = cls.department;
      departments.add(cls.department);
      if (!institution.department) institution.department = cls.department;
      pendingCode = null;
      continue;
    }
    if (cls.kind === "semester" && cls.semester) {
      activeSemester = cls.semester;
      semesters.add(cls.semester);
      pendingCode = null;
      continue;
    }

    if (cls.kind === "subject_code_only" && cls.courseCode) {
      pendingCode = cls.courseCode;
      // Check if previous line was an unprefixed subject title waiting for a code
      if (i > 0) {
        const prevText = lines[i - 1].text;
        if (looksLikeCandidateSubjectHeading(prevText) && !subjectLineIndices.has(i - 1)) {
          registerCatalog({
            name: prevText.replace(/^#+\s*/, "").trim(),
            code: pendingCode,
            credits: null,
            semester: activeSemester,
            department: activeDepartment,
            programme: activeProgramme,
            lineIndex: i - 1,
          });
          pendingCode = null;
        }
      }
      continue;
    }

    if ((cls.kind === "subject_explicit" || cls.kind === "subject_with_code") && cls.subjectName) {
      registerCatalog({
        name: cls.subjectName,
        code: cls.courseCode || pendingCode,
        credits: cls.credits ?? null,
        semester: activeSemester,
        department: activeDepartment,
        programme: activeProgramme,
        lineIndex: i,
      });
      pendingCode = null;
      continue;
    }

    if (cls.kind === "subject_table_row" && cls.subjectName) {
      registerCatalog({
        name: cls.subjectName,
        code: cls.courseCode || null,
        credits: cls.credits ?? null,
        semester: activeSemester,
        department: activeDepartment,
        programme: activeProgramme,
        lineIndex: i,
      });
      pendingCode = null;
      continue;
    }

    // Detect standalone subject title line immediately preceding Unit 1 / Module 1 / Chapter 1
    if (cls.kind === "unit" && (cls.unitNumber === 1 || cls.unitNumber === null)) {
      for (let back = 1; back <= 4 && i - back >= 0; back++) {
        const idx = i - back;
        const cand = lines[idx].text;
        const candCls = classifyAcademicLine(cand);
        if (candCls.kind === "subject_code_only" && candCls.courseCode) {
          pendingCode = pendingCode || candCls.courseCode;
          continue;
        }
        if (isMetadataLine(cand) || candCls.kind === "semester") continue;
        if (candCls.kind === "unit" || candCls.kind === "metadata_header") break;
        if (
          candCls.kind === "programme" ||
          candCls.kind === "department" ||
          candCls.kind === "programme_and_department" ||
          candCls.kind === "university" ||
          candCls.kind === "institution"
        ) {
          break;
        }
        if (looksLikeCandidateSubjectHeading(cand)) {
          registerCatalog({
            name: cand.replace(/^#+\s*/, "").trim(),
            code: pendingCode,
            credits: null,
            semester: activeSemester,
            department: activeDepartment,
            programme: activeProgramme,
            lineIndex: idx,
          });
          pendingCode = null;
          break;
        }
        break;
      }
    }

    // Pair trailing pendingCode with immediate next plain title line
    if (pendingCode && looksLikeCandidateSubjectHeading(text) && !subjectLineIndices.has(i)) {
      registerCatalog({
        name: text.replace(/^#+\s*/, "").trim(),
        code: pendingCode,
        credits: null,
        semester: activeSemester,
        department: activeDepartment,
        programme: activeProgramme,
        lineIndex: i,
      });
      pendingCode = null;
    }
  }

  return {
    institution,
    programmes: Array.from(programmes),
    departments: Array.from(departments),
    semesters: Array.from(semesters),
    catalog,
    subjectLineIndices,
  };
}

/**
 * Layer 2: 10-Step Deterministic NLP Academic Hierarchy & Subject-Wise Unit Grouping
 * Works completely offline without external AI credits.
 */
export function extractAcademicStructureDeterministic(
  rawText: string,
  pages?: DocumentPageSummary[],
  filename?: string
): AnalyzedAcademicDocument {
  const start = Date.now();
  const lines = buildIndexedLines(rawText, pages);
  if (lines.length === 0) {
    throw new Error("Unable to extract readable text from this document.");
  }

  // Steps 1-4: Pre-scan whole document context & discover subject catalog
  const preScan = preScanDocumentContext(lines);

  const bulletRegex = /^[\*\-•\u2022\u25E6\u25AA]\s*(.+)$/;
  const numberedTopicRegex = /^(?:\d+\.\d+|\d+\)|\(\d+\)|[a-z]\)|\([a-z]\))\s*(.+)$/i;
  const markdownH2H3Regex = /^#{2,4}\s+(.+)$/;
  const romanNumeralSectionRegex = /^([IVXLCDM]+)\.[\s\-–]+([A-Z].+)$/;
  const numberedMajorSectionRegex = /^(\d+)\.[\s\-–]+([A-Z][A-Za-z0-9\s,–\-\(\)&:/]{3,95})$/;

  const subjects: AcademicSubjectExtraction[] = [];
  const ctx: {
    subject: AcademicSubjectExtraction | null;
    section: AcademicSection | null;
    topic: AcademicTopic | null;
  } = {
    subject: null,
    section: null,
    topic: null,
  };

  let activeProgramme = preScan.institution.programme || null;
  let activeDepartment = preScan.institution.department || null;
  let activeSemester = preScan.semesters[0] || null;
  let pendingCourseCode: string | null = null;

  // Track subject-level metadata block inside each subject
  let activeMetaBlock:
    | "none"
    | "objectives"
    | "outcomes"
    | "references"
    | "exam"
    | "practical"
    | "notes" = "none";

  const docExamInfo: ExaminationInfo = { assessmentPatterns: [], markDistribution: [] };
  const docObjectives: string[] = [];
  const docOutcomes: string[] = [];
  const docPrerequisites: string[] = [];
  const docReferences: string[] = [];
  const docPractical: string[] = [];
  const docNotes: string[] = [];

  function makeRef(entry: IndexedLine, heading?: string | null): SourceReference {
    return {
      filename: filename || undefined,
      pageNumber: entry.pageNumber,
      originalHeading: heading ?? entry.text,
      originalText: entry.text,
      confidence: 0.86,
    };
  }

  function findCatalogMatchByText(text: string): CatalogSubjectEntry | undefined {
    const clean = text.replace(/^[#\*\-•\s]+/, "").trim().toLowerCase();
    if (!clean) return undefined;
    return preScan.catalog.find(
      (c) =>
        c.name.toLowerCase() === clean ||
        (c.code && clean === `${c.code.toLowerCase()} ${c.name.toLowerCase()}`) ||
        (c.code && clean === `${c.code.toLowerCase()}: ${c.name.toLowerCase()}`)
    );
  }

  function switchToOrCreateSubject(
    name: string,
    code: string | null,
    entry: IndexedLine,
    options: { credits?: number | null; needsVerification?: boolean; preferSwitch?: boolean } = {}
  ): AcademicSubjectExtraction {
    const cleanName = name.replace(/^[#\*\-•\s]+/, "").trim();
    const match = subjects.find(
      (s) =>
        (code && s.code && s.code.toLowerCase() === code.toLowerCase()) ||
        (s.name.toLowerCase() === cleanName.toLowerCase() &&
          (!activeSemester || !s.semester || s.semester === activeSemester))
    );

    if (match) {
      if (code && !match.code) match.code = code;
      if (
        cleanName &&
        match.name.toLowerCase().startsWith(cleanName.toLowerCase()) &&
        /^\s+\d+(?:\.\d+)?$/.test(match.name.slice(cleanName.length))
      ) {
        match.name = cleanName;
      }
      if (options.credits !== undefined && options.credits !== null && match.credits == null) {
        match.credits = options.credits;
      }
      if (activeSemester && !match.semester) match.semester = activeSemester;
      if (activeDepartment && !match.department) match.department = activeDepartment;
      if (activeProgramme && !match.programme) match.programme = activeProgramme;
      ctx.subject = match;
      ctx.section = null;
      ctx.topic = null;
      activeMetaBlock = "none";
      return match;
    }

    const sub: AcademicSubjectExtraction = {
      name: cleanName,
      code,
      courseType: null,
      programme: activeProgramme || preScan.institution.programme || null,
      department: activeDepartment || preScan.institution.department || null,
      degree: preScan.institution.degree || null,
      semester: activeSemester,
      academicYear: preScan.institution.academicYear || null,
      credits: options.credits ?? null,
      duration: null,
      lectureHours: null,
      practicalHours: null,
      description: null,
      objectives: [],
      outcomes: [],
      prerequisites: [],
      examInfo: { assessmentPatterns: [], markDistribution: [] },
      references: [],
      practicalInfo: null,
      academicNotes: null,
      institution: preScan.institution,
      confidence: options.needsVerification ? 0.55 : 0.88,
      needsVerification: Boolean(options.needsVerification),
      sourceRef: makeRef(entry, cleanName),
      sections: [],
      units: [],
    };
    subjects.push(sub);
    ctx.subject = sub;
    ctx.section = null;
    ctx.topic = null;
    activeMetaBlock = "none";
    return sub;
  }

  function createSection(
    name: string,
    entry: IndexedLine,
    unitNumber: number | null,
    explicitType?: SectionType
  ): AcademicSection {
    if (!ctx.subject) {
      // NEVER assign Programme, Department, or University as Subject Name!
      switchToOrCreateSubject(
        "Untitled Subject (Needs Verification)",
        pendingCourseCode,
        entry,
        { needsVerification: true }
      );
      pendingCourseCode = null;
    }

    const targetSub = ctx.subject!;
    const cleanedName = name.replace(/^#{2,4}\s*/, "").trim();
    const type = explicitType || inferSectionType(cleanedName);
    const sec: AcademicSection = {
      name: cleanedName,
      type,
      unitNumber: unitNumber ?? targetSub.sections.length + 1,
      sourcePage: entry.pageNumber,
      order: targetSub.sections.length + 1,
      topics: [],
      confidence: 0.86,
      sourceRef: makeRef(entry, cleanedName),
    };
    targetSub.sections.push(sec);
    targetSub.units.push(sec);
    ctx.section = sec;
    ctx.topic = null;
    activeMetaBlock = "none";
    return sec;
  }

  // Seed catalog subjects found in tables/lists so they preserve order & semester
  for (let i = 0; i < lines.length; i++) {
    const entry = lines[i];
    const rawLine = entry.raw;
    const line = entry.text.replace(/^\*{1,2}(.*?)\*{1,2}:?/, "$1:").trim();
    const cls = classifyAcademicLine(line);

    // 1. Update active hierarchy context — NEVER create a Subject from these!
    if (cls.kind === "university" || cls.kind === "institution" || cls.kind === "regulation" || cls.kind === "academic_year" || cls.kind === "document_banner") {
      activeMetaBlock = "none";
      continue;
    }
    if (cls.kind === "programme_and_department") {
      if (cls.programme) activeProgramme = cls.programme;
      if (cls.department) activeDepartment = cls.department;
      activeMetaBlock = "none";
      pendingCourseCode = null;
      continue;
    }
    if (cls.kind === "programme") {
      if (cls.programme) activeProgramme = cls.programme;
      activeMetaBlock = "none";
      pendingCourseCode = null;
      continue;
    }
    if (cls.kind === "department") {
      if (cls.department) activeDepartment = cls.department;
      activeMetaBlock = "none";
      pendingCourseCode = null;
      continue;
    }
    if (cls.kind === "semester") {
      if (cls.semester) activeSemester = cls.semester;
      activeMetaBlock = "none";
      pendingCourseCode = null;
      continue;
    }

    // 2. Subject-level scalar metadata lines (Credits, Exam Marks, Hours, Prerequisites)
    const credMatch = line.match(/^(?:credits?|credit\s*hours?)\s*[:\-–]\s*([0-9]+(?:\.[0-9]+)?)/i);
    if (credMatch) {
      const n = parseFloat(credMatch[1]);
      if (!isNaN(n) && ctx.subject) ctx.subject.credits = n;
      continue;
    }

    const prereqMatch = line.match(/^(?:prerequisites?|pre-requisites?)\s*[:\-–]\s*(.+)$/i);
    if (prereqMatch) {
      const val = prereqMatch[1].trim();
      if (ctx.subject) ctx.subject.prerequisites?.push(val);
      else docPrerequisites.push(val);
      continue;
    }

    const maxMarksMatch = line.match(/(?:max(?:imum)?\s*marks|total\s*marks)\s*[:\-–]\s*(.+)$/i);
    if (maxMarksMatch) {
      const targetExam = ctx.subject?.examInfo || docExamInfo;
      targetExam.maxMarks = maxMarksMatch[1].trim();
      continue;
    }
    const internalMatch = line.match(/(?:internal\s*(?:assessment|marks)|cie|sessional\s*marks)\s*[:\-–]\s*(.+)$/i);
    if (internalMatch) {
      const targetExam = ctx.subject?.examInfo || docExamInfo;
      targetExam.internalMarks = internalMatch[1].trim();
      continue;
    }
    const externalMatch = line.match(/(?:external\s*(?:assessment|marks|exam)|see|end\s*semester\s*(?:exam|marks))\s*[:\-–]\s*(.+)$/i);
    if (externalMatch) {
      const targetExam = ctx.subject?.examInfo || docExamInfo;
      targetExam.externalMarks = externalMatch[1].trim();
      continue;
    }
    const durationMatch = line.match(/(?:exam(?:ination)?\s*duration|duration\s*of\s*exam)\s*[:\-–]\s*(.+)$/i);
    if (durationMatch) {
      const targetExam = ctx.subject?.examInfo || docExamInfo;
      targetExam.examDuration = durationMatch[1].trim();
      continue;
    }
    const ltpMatch = line.match(/^(?:lecture\s*hours?|l\s*[-/]\s*t\s*[-/]\s*p|hours\s*\/\s*week)\s*[:\-–]\s*(.+)$/i);
    if (ltpMatch) {
      if (ctx.subject) ctx.subject.lectureHours = ltpMatch[1].trim();
      continue;
    }

    // 3. Course Code on its own line
    if (cls.kind === "subject_code_only" && cls.courseCode) {
      if (ctx.subject && !ctx.subject.code && ctx.subject.sections.length === 0) {
        ctx.subject.code = cls.courseCode;
      } else {
        pendingCourseCode = cls.courseCode;
      }
      continue;
    }

    // 4. Subject catalog match OR explicit subject heading OR lookback-verified heading
    const catalogHit = preScan.subjectLineIndices.get(i) || findCatalogMatchByText(line);
    if (cls.kind === "subject_table_row" && cls.subjectName) {
      switchToOrCreateSubject(cls.subjectName, cls.courseCode || null, entry, {
        credits: cls.credits ?? null,
      });
      pendingCourseCode = null;
      continue;
    }

    if ((cls.kind === "subject_with_code" || cls.kind === "subject_explicit") && cls.subjectName) {
      switchToOrCreateSubject(
        cls.subjectName,
        cls.courseCode || pendingCourseCode,
        entry,
        { credits: cls.credits ?? null }
      );
      pendingCourseCode = null;
      continue;
    }

    if (catalogHit) {
      switchToOrCreateSubject(
        catalogHit.name,
        catalogHit.code || pendingCourseCode,
        entry,
        { credits: catalogHit.credits ?? null }
      );
      pendingCourseCode = null;
      continue;
    }

    // 5. Metadata block headers (Objectives, Outcomes, References, Exam pattern, Practicals)
    if (cls.kind === "metadata_header") {
      if (/objective/i.test(line)) activeMetaBlock = "objectives";
      else if (/outcome/i.test(line)) activeMetaBlock = "outcomes";
      else if (/book|reference|reading|bibliography/i.test(line)) activeMetaBlock = "references";
      else if (/exam|paper|assessment|evaluation|mark/i.test(line)) activeMetaBlock = "exam";
      else if (/practical|lab|experiment/i.test(line)) activeMetaBlock = "practical";
      else activeMetaBlock = "notes";
      continue;
    }

    if (/^(?:co|clo|lo)\s*[-:.]?\s*\d+\s*[:\-–]/i.test(line)) {
      if (ctx.subject) ctx.subject.outcomes?.push(line);
      else docOutcomes.push(line);
      continue;
    }

    // 6. Unit / Module / Chapter / Section headings
    if (cls.kind === "unit" && cls.unitTitle) {
      // Handle Unit 1 reset if previous subject had >= 2 units and a subject line wasn't tagged cleanly
      if (
        ctx.subject &&
        ctx.subject.sections.length >= 2 &&
        cls.unitNumber === 1 &&
        (ctx.subject.sections[ctx.subject.sections.length - 1]?.unitNumber || 1) >= 2
      ) {
        // Scan backward 1-3 lines for a non-unit, non-metadata subject title
        for (let b = 1; b <= 3 && i - b >= 0; b++) {
          const prevLine = lines[i - b].text;
          if (looksLikeCandidateSubjectHeading(prevLine) && ctx.subject.name.toLowerCase() !== prevLine.toLowerCase()) {
            switchToOrCreateSubject(prevLine, pendingCourseCode, lines[i - b]);
            pendingCourseCode = null;
            break;
          }
        }
      }

      // If heading has "Unit 1: Heading: topic1, topic2; topic3", split title and inline topics
      const twoColon = cls.unitTitle.match(/^((?:unit|module|chapter|part|section|block)\s*[-–.]?\s*[0-9ivx]+\s*[:\-–]\s*[^:]{3,65}):\s+(.+)$/i);
      if (twoColon) {
        const sec = createSection(twoColon[1].trim(), entry, cls.unitNumber ?? null);
        const ref = makeRef(entry, sec.name);
        sec.topics.push(...parseCurriculumPhraseToTopics(twoColon[2], ref));
        continue;
      }

      createSection(cls.unitTitle, entry, cls.unitNumber ?? null);
      continue;
    }

    if (activeMetaBlock !== "none") {
      const cleanItem = line.replace(/^[\*\-•\d\.\)\s]+/, "").trim();
      if (cleanItem.length > 3) {
        if (activeMetaBlock === "objectives") {
          (ctx.subject?.objectives || docObjectives).push(cleanItem);
        } else if (activeMetaBlock === "outcomes") {
          (ctx.subject?.outcomes || docOutcomes).push(line.replace(/^[\*\-•\s]+/, "").trim());
        } else if (activeMetaBlock === "references") {
          (ctx.subject?.references || docReferences).push(line.replace(/^[\*\-•\s]+/, "").trim());
        } else if (activeMetaBlock === "exam") {
          const target = ctx.subject?.examInfo || docExamInfo;
          target.markDistribution?.push(line);
        } else if (activeMetaBlock === "practical") {
          if (ctx.subject) {
            ctx.subject.practicalInfo = ctx.subject.practicalInfo
              ? `${ctx.subject.practicalInfo}\n${line}`
              : line;
          } else {
            docPractical.push(line);
          }
        } else if (activeMetaBlock === "notes") {
          if (ctx.subject) {
            ctx.subject.academicNotes = ctx.subject.academicNotes
              ? `${ctx.subject.academicNotes}\n${line}`
              : line;
          } else {
            docNotes.push(line);
          }
        }
      }
      continue;
    }

    // Markdown H2/H3 not caught above
    const h2Match = line.match(markdownH2H3Regex);
    if (h2Match) {
      const heading = h2Match[1].trim();
      if (!isProgrammeOrDepartmentText(heading)) {
        if (ctx.subject && ctx.subject.name.toLowerCase() === heading.toLowerCase()) {
          continue;
        }
        createSection(heading, entry, null);
      }
      continue;
    }

    // Roman numeral sections (e.g. "I. Cellular Pathology")
    const romanMatch = line.match(romanNumeralSectionRegex);
    if (romanMatch && line.length < 105 && !isProgrammeOrDepartmentText(line)) {
      createSection(line, entry, parseRomanOrInt(romanMatch[1]));
      continue;
    }

    // Numbered major headings (e.g. "1. Introduction to Microeconomics")
    const numSecMatch = line.match(numberedMajorSectionRegex);
    if (
      numSecMatch &&
      line.length < 95 &&
      !line.includes(",") &&
      !isProgrammeOrDepartmentText(line) &&
      (!ctx.section || ctx.section.topics.length > 0)
    ) {
      createSection(line, entry, parseInt(numSecMatch[1], 10));
      continue;
    }

    // Ignore pipe-table header rows
    if (
      line.includes(" | ") &&
      line
        .split(" | ")
        .some((c) => /^(?:code|course\s*code|subject|title|credits|unit|sl\.?no|s\.?no)$/i.test(c.trim()))
    ) {
      continue;
    }

    // Pipe-separated unit row ("Unit I | Topic 1; Topic 2")
    if (line.includes(" | ")) {
      const cells = line.split(" | ").map((c) => c.trim()).filter(Boolean);
      if (cells.length >= 2 && /^(?:unit|module|chapter|week|part)\b/i.test(cells[0])) {
        const clsUnit = classifyAcademicLine(cells[0]);
        const sec = createSection(cells[0], entry, clsUnit.unitNumber ?? null);
        const ref = makeRef(entry, sec.name);
        for (const chunk of cells
          .slice(1)
          .join("; ")
          .split(/[;•]/)
          .map((s) => s.trim())
          .filter(Boolean)) {
          sec.topics.push(...parseCurriculumPhraseToTopics(chunk, ref));
        }
        continue;
      }
    }

    // 7. Topics & Subtopics
    const bMatch = line.match(bulletRegex);
    const numMatch = line.match(numberedTopicRegex);
    const isIndented = rawLine.startsWith("  ") || rawLine.startsWith("\t");

    let candidateTopic = "";
    if (bMatch) candidateTopic = bMatch[1].trim();
    else if (numMatch) candidateTopic = numMatch[1].trim();
    else if (line.length > 2 && !isMetadataLine(line)) candidateTopic = line;

    if (!candidateTopic) continue;

    if (ctx.section) {
      if (
        isIndented &&
        ctx.topic &&
        ctx.topic.name !== candidateTopic &&
        candidateTopic.length < 120
      ) {
        ctx.topic.subtopics.push(candidateTopic);
        continue;
      }
      const ref = makeRef(entry, ctx.section.name);
      const parsedTopics = parseCurriculumPhraseToTopics(candidateTopic, ref);
      if (parsedTopics.length > 0) {
        ctx.section.topics.push(...parsedTopics);
        ctx.topic = parsedTopics[parsedTopics.length - 1];
      }
    } else if ((bMatch || numMatch) && ctx.subject) {
      const defaultSec = createSection("Course Curriculum", entry, 1, "unit");
      const ref = makeRef(entry, defaultSec.name);
      const parsedTopics = parseCurriculumPhraseToTopics(candidateTopic, ref);
      if (parsedTopics.length > 0) {
        defaultSec.topics.push(...parsedTopics);
        ctx.topic = parsedTopics[parsedTopics.length - 1];
      }
    }
  }

  // Fallback for unstructured single-document outlines with no explicit unit headings
  if (
    subjects.length === 0 ||
    subjects.every((s) => s.sections.every((sec) => sec.topics.length === 0))
  ) {
    const usableLines = lines.filter((l) => {
      if (l.text.length <= 2 || isMetadataLine(l.text)) return false;
      const c = classifyAcademicLine(l.text);
      return (
        c.kind !== "university" &&
        c.kind !== "institution" &&
        c.kind !== "programme" &&
        c.kind !== "department" &&
        c.kind !== "programme_and_department" &&
        c.kind !== "semester" &&
        c.kind !== "regulation" &&
        c.kind !== "academic_year" &&
        c.kind !== "document_banner"
      );
    });

    if (usableLines.length > 0) {
      const candidateFirst = usableLines[0].text.replace(/^[#\*\-\s]+/, "").trim();
      const firstIsSafe =
        !isProgrammeOrDepartmentText(candidateFirst) && usableLines.length > 1;
      const sub =
        ctx.subject ||
        switchToOrCreateSubject(
          firstIsSafe ? candidateFirst : "Untitled Subject (Needs Verification)",
          pendingCourseCode,
          usableLines[0],
          { needsVerification: true }
        );
      const sec =
        sub.sections[0] || createSection("Course Outline", usableLines[0], 1, "section");
      const startIdx = sub.name === candidateFirst ? 1 : 0;
      for (let i = startIdx; i < usableLines.length; i++) {
        const tText = usableLines[i].text.replace(/^[\*\-•\d\.\)\s]+/, "").trim();
        if (tText.length > 2 && tText !== sub.name) {
          const parsed = parseCurriculumPhraseToTopics(tText, makeRef(usableLines[i], sec.name));
          for (const item of parsed) {
            sec.topics.push({ ...item, confidence: 0.72, needsVerification: true });
          }
        }
      }
      sub.needsVerification = true;
    }
  }

  // Keep subjects that have units OR were explicitly discovered with course codes in schedule tables
  const validSubjects = subjects.filter(
    (s) =>
      (s.sections.length > 0 && s.sections.some((sec) => sec.topics.length > 0)) ||
      (s.code && s.name && !isProgrammeOrDepartmentText(s.name))
  );

  // Merge document-level preamble metadata into subjects that didn't define their own
  for (const sub of validSubjects) {
    if ((!sub.objectives || sub.objectives.length === 0) && docObjectives.length > 0) {
      sub.objectives = [...docObjectives];
    }
    if ((!sub.outcomes || sub.outcomes.length === 0) && docOutcomes.length > 0) {
      sub.outcomes = [...docOutcomes];
    }
    if ((!sub.prerequisites || sub.prerequisites.length === 0) && docPrerequisites.length > 0) {
      sub.prerequisites = [...docPrerequisites];
    }
    if ((!sub.references || sub.references.length === 0) && docReferences.length > 0) {
      sub.references = [...docReferences];
    }
    if (!sub.practicalInfo && docPractical.length > 0) {
      sub.practicalInfo = docPractical.join("\n");
    }
    if (!sub.academicNotes && docNotes.length > 0) {
      sub.academicNotes = docNotes.join("\n");
    }
    if (
      sub.examInfo &&
      !sub.examInfo.maxMarks &&
      !sub.examInfo.internalMarks &&
      !sub.examInfo.externalMarks &&
      !sub.examInfo.examDuration
    ) {
      sub.examInfo =
        docExamInfo.maxMarks ||
        docExamInfo.internalMarks ||
        docExamInfo.externalMarks ||
        docExamInfo.examDuration
          ? { ...docExamInfo }
          : null;
    }
    sub.units = sub.sections;
  }

  const sectionTotal = validSubjects.reduce((sum, s) => sum + s.sections.length, 0);

  return {
    institution: preScan.institution,
    programme: preScan.institution.programme || preScan.programmes[0] || null,
    programmes: preScan.programmes,
    department: preScan.institution.department || preScan.departments[0] || null,
    departments: preScan.departments,
    semester: preScan.semesters[0] || null,
    semesters: preScan.semesters,
    academicYear: preScan.institution.academicYear || null,
    subjects: validSubjects,
    warnings: [],
    aiMetadata: {
      provider: "deterministic-nlp",
      model: null,
      chunkCount: 1,
      ocrUsed: false,
      processingMs: Date.now() - start,
      warnings: [],
      averageConfidence: 0.82,
      aiAvailability: "local_only",
      processingMethod: "Built-in Local Document Analysis",
      friendlyNotice:
        "Your document was processed using Achievex's built-in document analysis system.",
      extractedSubjectCount: validSubjects.length,
      extractedSectionCount: sectionTotal,
    },
  };
}

function buildOverlappingChunks(
  rawText: string,
  pages?: DocumentPageSummary[],
  maxChunkChars = 18000,
  overlapChars = 1200
): { text: string; startPage: number; endPage: number }[] {
  const full =
    pages && pages.length > 1
      ? pages.map((p) => `[PAGE ${p.pageNumber}]\n${p.text}`).join("\n\n")
      : rawText;

  if (full.length <= maxChunkChars) {
    return [{ text: full, startPage: 1, endPage: pages?.length || 1 }];
  }

  const chunks: { text: string; startPage: number; endPage: number }[] = [];
  let cursor = 0;

  while (cursor < full.length) {
    let end = Math.min(full.length, cursor + maxChunkChars);
    if (end < full.length) {
      const breakIdx = full.lastIndexOf("\n\n", end);
      if (breakIdx > cursor + maxChunkChars * 0.6) {
        end = breakIdx;
      }
    }

    const slice = full.slice(cursor, end);
    const pageMatches = [...slice.matchAll(/\[PAGE\s+(\d+)\]/g)].map((m) => Number(m[1]));
    const startPage = pageMatches[0] || 1;
    const endPage = pageMatches[pageMatches.length - 1] || startPage;

    chunks.push({ text: slice, startPage, endPage });
    if (end >= full.length) break;
    cursor = Math.max(cursor + 1, end - overlapChars);
  }

  return chunks;
}

function buildAIPrompt(chunkText: string, contextHeader: string): string {
  return `You are Achievex's Academic Hierarchy & Curriculum Classification Engine.
Analyze ONLY the supplied academic document text and produce the exact hierarchy:
University -> Institution -> Programme -> Department -> Academic Year / Regulation -> Semester -> Subject -> Unit -> Topic -> Subtopic.

CRITICAL CLASSIFICATION RULES:
1. NEVER classify a Programme (e.g. B.Tech, B.E., B.Sc, B.Com, MBA, MCA), a Department (e.g. Computer Science and Engineering, Mechanical Engineering, Information Technology, Commerce), or a University/College name as a Subject!
   - Example: "B.TECH COMPUTER SCIENCE AND ENGINEERING" is Programme ("B.Tech") + Department ("Computer Science and Engineering"). Extract it into institution/programme/department — NEVER as a subject name.
2. Identify EVERY distinct actual Subject/Course separately in "subjects", with its own course code, semester, credits, objectives, outcomes, exam info, and ONLY the units belonging to THAT subject.
   - NEVER dump all units from multiple subjects under one subject!
3. If the document covers multiple semesters or multiple departments, tag each subject with its specific semester and department.
4. Preserve original unit/module/chapter headings and course codes even if a course code appears on an adjacent line.
5. Extract ONLY information actually present in the text. Set unavailable optional fields to null (or [] for arrays). Never invent course codes, credits, units, or topics.
6. Include integer "unitNumber", "sourcePage" (from [PAGE N] markers), and verbatim "sourceHeading".

${contextHeader ? `Document Context From Earlier Pages:\n${contextHeader}\n` : ""}
Return strictly valid RFC 8259 JSON matching:
{
  "institution": {
    "universityName": null,
    "collegeName": null,
    "institutionName": null,
    "department": null,
    "academicYear": null,
    "regulation": null,
    "programme": null,
    "degree": null
  },
  "programme": null,
  "department": null,
  "semester": null,
  "academicYear": null,
  "subjects": [
    {
      "name": "Exact Subject/Course Name (NEVER programme/department name)",
      "code": null,
      "courseType": null,
      "programme": null,
      "department": null,
      "degree": null,
      "semester": null,
      "academicYear": null,
      "credits": null,
      "duration": null,
      "lectureHours": null,
      "practicalHours": null,
      "description": null,
      "objectives": [],
      "outcomes": [],
      "prerequisites": [],
      "examInfo": {
        "assessmentPatterns": [],
        "examDuration": null,
        "maxMarks": null,
        "internalMarks": null,
        "externalMarks": null,
        "questionPaperPattern": null,
        "markDistribution": []
      },
      "references": [],
      "practicalInfo": null,
      "academicNotes": null,
      "sourcePage": 1,
      "sourceHeading": "Verbatim subject heading",
      "sections": [
        {
          "name": "Exact unit/module/chapter heading",
          "type": "unit",
          "unitNumber": 1,
          "order": 1,
          "sourcePage": 1,
          "topics": [
            {
              "name": "Exact topic title",
              "subtopics": ["Subtopic 1"],
              "importantConcepts": [],
              "description": null,
              "sourcePage": 1
            }
          ]
        }
      ]
    }
  ]
}

Document Content:
${chunkText}`;
}

function sanitizeJsonText(str: string): string {
  return str
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();
}

function findSourceLocationInPages(
  phrase: string,
  pages: DocumentPageSummary[],
  filename?: string,
  preferredHeading?: string | null
): SourceReference {
  const cleanPhrase = phrase.trim().toLowerCase();
  const tokens = cleanPhrase.split(/[^a-z0-9]+/).filter((w) => w.length >= 3);

  let bestPage: number | null = pages[0]?.pageNumber ?? 1;
  let bestLine = "";
  let bestScore = 0;

  for (const p of pages) {
    const pLines = p.text.split(/\r?\n/);
    for (const rawLine of pLines) {
      const lineLower = rawLine.toLowerCase();
      if (cleanPhrase && lineLower.includes(cleanPhrase)) {
        return {
          filename,
          pageNumber: p.pageNumber,
          originalHeading: preferredHeading || rawLine.trim(),
          originalText: rawLine.trim(),
          confidence: 0.96,
        };
      }
      if (tokens.length > 0) {
        const hits = tokens.filter((t) => lineLower.includes(t)).length;
        const ratio = hits / tokens.length;
        if (ratio > bestScore) {
          bestScore = ratio;
          bestPage = p.pageNumber;
          bestLine = rawLine.trim();
        }
      }
    }
  }

  return {
    filename,
    pageNumber: bestPage,
    originalHeading: preferredHeading || null,
    originalText: bestLine || null,
    confidence: Math.round(Math.max(0.35, Math.min(0.95, bestScore)) * 100) / 100,
  };
}

function mergeSubjectsAcrossChunks(
  chunkSubjects: AcademicSubjectExtraction[]
): AcademicSubjectExtraction[] {
  const merged = new Map<string, AcademicSubjectExtraction>();

  for (const sub of chunkSubjects) {
    const key = `${(sub.code || sub.name).trim().toLowerCase()}::${(sub.semester || "").trim().toLowerCase()}`;
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, sub);
      continue;
    }

    existing.code = existing.code || sub.code;
    existing.programme = existing.programme || sub.programme;
    existing.department = existing.department || sub.department;
    existing.degree = existing.degree || sub.degree;
    existing.semester = existing.semester || sub.semester;
    existing.academicYear = existing.academicYear || sub.academicYear;
    existing.credits = existing.credits ?? sub.credits;
    existing.description = existing.description || sub.description;
    existing.practicalInfo = existing.practicalInfo || sub.practicalInfo;
    existing.academicNotes = existing.academicNotes || sub.academicNotes;
    existing.objectives = Array.from(
      new Set([...(existing.objectives || []), ...(sub.objectives || [])])
    );
    existing.outcomes = Array.from(
      new Set([...(existing.outcomes || []), ...(sub.outcomes || [])])
    );
    existing.prerequisites = Array.from(
      new Set([...(existing.prerequisites || []), ...(sub.prerequisites || [])])
    );
    existing.references = Array.from(
      new Set([...(existing.references || []), ...(sub.references || [])])
    );

    const seenSections = new Set(existing.sections.map((s) => s.name.trim().toLowerCase()));
    for (const sec of sub.sections) {
      const secKey = sec.name.trim().toLowerCase();
      if (!seenSections.has(secKey)) {
        seenSections.add(secKey);
        existing.sections.push({ ...sec, order: existing.sections.length + 1 });
        existing.units = existing.sections;
      } else {
        const targetSec = existing.sections.find((s) => s.name.trim().toLowerCase() === secKey);
        if (targetSec) {
          const seenTopics = new Set(targetSec.topics.map((t) => t.name.trim().toLowerCase()));
          for (const t of sec.topics) {
            if (!seenTopics.has(t.name.trim().toLowerCase())) {
              seenTopics.add(t.name.trim().toLowerCase());
              targetSec.topics.push(t);
            }
          }
        }
      }
    }
  }

  return Array.from(merged.values());
}

/**
 * Post-AI Classification Guard:
 * Prevents Programme/Department/University strings from ever appearing as Subject Name,
 * and falls back to multi-subject NLP grouping if AI collapsed multiple subjects into one header.
 */
function validateAndCorrectHierarchy(
  aiSubjects: AcademicSubjectExtraction[],
  deterministicResult: AnalyzedAcademicDocument | null,
  mergedInstitution: InstitutionInfo,
  warnings: string[]
): AcademicSubjectExtraction[] {
  if (aiSubjects.length === 0) {
    return deterministicResult?.subjects || [];
  }

  const realDetSubjects = (deterministicResult?.subjects || []).filter(
    (s) => !isProgrammeOrDepartmentText(s.name) && !s.name.startsWith("Untitled Subject")
  );

  const hasCollapsedMisclassifiedSubject = aiSubjects.some((s) =>
    isProgrammeOrDepartmentText(s.name)
  );

  // If AI misclassified Programme/Department as Subject AND Layer 2 NLP detected distinct genuine subjects, prefer genuine grouping!
  if (hasCollapsedMisclassifiedSubject && realDetSubjects.length >= 1) {
    warnings.push(
      "Normalized programme/department header separately from individual course subjects."
    );
    return realDetSubjects;
  }

  // Otherwise scrub any lingering Programme/Department names out of subject.name cleanly
  return aiSubjects.map((sub) => {
    if (isProgrammeOrDepartmentText(sub.name)) {
      const cls = classifyAcademicLine(sub.name);
      if (cls.programme && !mergedInstitution.programme) {
        mergedInstitution.programme = cls.programme;
      }
      if (cls.department && !mergedInstitution.department) {
        mergedInstitution.department = cls.department;
      }
      warnings.push(
        `Header "${sub.name}" was classified as Programme/Department metadata; please verify or enter the specific subject name.`
      );
      return {
        ...sub,
        name: "Untitled Subject (Needs Verification)",
        programme: sub.programme || cls.programme || mergedInstitution.programme,
        department: sub.department || cls.department || mergedInstitution.department,
        needsVerification: true,
      };
    }
    return sub;
  });
}

/**
 * Complete Multi-Layer Analysis Entry Point (Layers 2, 3, and 4)
 */
export async function analyzeAcademicDocument(params: {
  rawText: string;
  pages?: DocumentPageSummary[];
  filename?: string;
  ocrUsed?: boolean;
  extractionWarnings?: string[];
  geminiApiKey?: string;
  openaiApiKey?: string;
  bypassCooldown?: boolean;
}): Promise<AnalyzedAcademicDocument> {
  const start = Date.now();
  const { rawText, filename } = params;
  const pages: DocumentPageSummary[] =
    params.pages && params.pages.length > 0
      ? params.pages
      : [
          {
            pageNumber: 1,
            label: "Document",
            text: rawText,
            extractionMethod: params.ocrUsed ? "ocr" : "text",
            confidence: params.ocrUsed ? 0.8 : 0.95,
          },
        ];

  const warnings: string[] = [...(params.extractionWarnings || [])];

  // Always run full-document 10-step Local NLP first as resilient baseline & provenance anchor
  let deterministicResult: AnalyzedAcademicDocument | null = null;
  try {
    deterministicResult = extractAcademicStructureDeterministic(rawText, pages, filename);
  } catch (detErr) {
    console.warn("Deterministic NLP baseline issue:", detErr);
  }

  const geminiKey =
    params.geminiApiKey !== undefined
      ? params.geminiApiKey.trim()
      : (process.env.GEMINI_API_KEY || "").trim();

  const hasAnyKey = Boolean(geminiKey);
  const chunks = buildOverlappingChunks(rawText, pages);
  const aiSubjects: AcademicSubjectExtraction[] = [];
  let aiInstitution: InstitutionInfo = {};
  let aiProgramme: string | null = null;
  let aiDepartment: string | null = null;
  let aiSemester: string | null = null;
  let aiAcademicYear: string | null = null;

  let usedProvider: AIMetadataSummary["provider"] = "deterministic-nlp";
  let usedModel: string | null = null;
  let geminiFailed = false;
  let geminiFailureKind: string | null = null;
  let geminiDisabled = !geminiKey;

  if (rawText.trim().length > 25 && hasAnyKey) {
    const contextHeader = deterministicResult
      ? [
          deterministicResult.institution.universityName &&
            `University: ${deterministicResult.institution.universityName}`,
          deterministicResult.programme && `Programme: ${deterministicResult.programme}`,
          deterministicResult.department && `Department: ${deterministicResult.department}`,
          deterministicResult.semesters?.length &&
            `Detected Semesters: ${deterministicResult.semesters.join(", ")}`,
          deterministicResult.subjects.length > 0 &&
            `Detected Subject Titles: ${deterministicResult.subjects
              .map((s) => (s.code ? `${s.code} ${s.name}` : s.name))
              .join("; ")}`,
        ]
          .filter(Boolean)
          .join("\n")
      : "";

    for (let cIdx = 0; cIdx < chunks.length; cIdx++) {
      if (geminiDisabled) {
        break;
      }

      const chunk = chunks[cIdx];
      const prompt = buildAIPrompt(chunk.text, contextHeader);
      let rawJson: string | null = null;

      if (!geminiDisabled && geminiKey) {
        try {
          const g = await callGeminiContent({
            apiKey: geminiKey,
            parts: [{ text: prompt }],
            jsonMode: true,
            temperature: 0.15,
            timeoutMs: 45000,
            bypassCooldown: params.bypassCooldown,
          });
          rawJson = g.text;
          usedProvider = "gemini";
          usedModel = g.model;
        } catch (err) {
          geminiFailed = true;
          const kind = err instanceof AIProviderCallError ? err.details.kind : "unavailable";
          geminiFailureKind = kind;
          console.warn(`Gemini semantic analysis unavailable (${kind}); falling back to local NLP.`);
          if (kind !== "timeout") {
            geminiDisabled = true;
          }
        }
      }

      if (rawJson) {
        try {
          const parsed = JSON.parse(sanitizeJsonText(rawJson)) as Record<string, unknown>;
          if (parsed.institution && typeof parsed.institution === "object") {
            aiInstitution = { ...aiInstitution, ...(parsed.institution as InstitutionInfo) };
          }
          if (typeof parsed.programme === "string" && !aiProgramme) aiProgramme = parsed.programme;
          if (typeof parsed.department === "string" && !aiDepartment) aiDepartment = parsed.department;
          if (typeof parsed.semester === "string" && !aiSemester) aiSemester = parsed.semester;
          if (typeof parsed.academicYear === "string" && !aiAcademicYear) {
            aiAcademicYear = parsed.academicYear;
          }

          const rawSubs = Array.isArray(parsed.subjects) ? parsed.subjects : [];
          for (const rawSub of rawSubs) {
            const s = rawSub as Record<string, unknown>;
            const subName = typeof s.name === "string" ? s.name.trim() : "";
            if (!subName) continue;

            const rawSecs = Array.isArray(s.sections)
              ? s.sections
              : Array.isArray(s.units)
              ? s.units
              : [];

            const sections: AcademicSection[] = [];
            for (let sIdx = 0; sIdx < rawSecs.length; sIdx++) {
              const sec = rawSecs[sIdx] as Record<string, unknown>;
              const secName =
                typeof sec.name === "string" && sec.name.trim()
                  ? sec.name.trim()
                  : `Section ${sIdx + 1}`;
              const rawTopics = Array.isArray(sec.topics) ? sec.topics : [];
              const topics: AcademicTopic[] = rawTopics
                .map((t) => {
                  if (typeof t === "string") {
                    const src = findSourceLocationInPages(t, pages, filename, secName);
                    return {
                      name: t.trim(),
                      subtopics: [],
                      sourcePage: src.pageNumber,
                      confidence: src.confidence,
                      needsVerification: (src.confidence || 0) < 0.55 || Boolean(params.ocrUsed),
                      sourceRef: src,
                    } as AcademicTopic;
                  }
                  const tObj = t as Record<string, unknown>;
                  const tName = typeof tObj.name === "string" ? tObj.name.trim() : "";
                  if (!tName) return null;
                  const src = findSourceLocationInPages(tName, pages, filename, secName);
                  if (typeof tObj.sourcePage === "number") src.pageNumber = tObj.sourcePage;
                  return {
                    name: tName,
                    subtopics: Array.isArray(tObj.subtopics)
                      ? tObj.subtopics.map((x) => String(x).trim()).filter(Boolean)
                      : [],
                    importantConcepts: Array.isArray(tObj.importantConcepts)
                      ? tObj.importantConcepts.map((x) => String(x).trim()).filter(Boolean)
                      : [],
                    description:
                      typeof tObj.description === "string" ? tObj.description.trim() : null,
                    sourcePage: src.pageNumber,
                    confidence: src.confidence,
                    needsVerification: (src.confidence || 0) < 0.55 || Boolean(params.ocrUsed),
                    sourceRef: src,
                  } as AcademicTopic;
                })
                .filter((x): x is AcademicTopic => Boolean(x && x.name));

              const secSrc = findSourceLocationInPages(secName, pages, filename, secName);
              if (typeof sec.sourcePage === "number") secSrc.pageNumber = sec.sourcePage;
              const unitNumMatch = secName.match(/(?:unit|module|chapter|part)\s*[-–.]?\s*([0-9ivx]+)/i);
              const inferredUnitNum =
                typeof sec.unitNumber === "number"
                  ? sec.unitNumber
                  : parseRomanOrInt(unitNumMatch?.[1]) ?? sIdx + 1;

              sections.push({
                name: secName,
                type: inferSectionType(secName, sec.type),
                unitNumber: inferredUnitNum,
                sourcePage: secSrc.pageNumber,
                order: typeof sec.order === "number" ? sec.order : sIdx + 1,
                topics,
                confidence: secSrc.confidence,
                sourceRef: secSrc,
              });
            }

            const subSrc = findSourceLocationInPages(
              subName,
              pages,
              filename,
              typeof s.sourceHeading === "string" ? s.sourceHeading : subName
            );
            if (typeof s.sourcePage === "number") subSrc.pageNumber = s.sourcePage;

            aiSubjects.push({
              name: subName,
              code: typeof s.code === "string" && s.code.trim() ? s.code.trim() : null,
              courseType: typeof s.courseType === "string" ? s.courseType.trim() : null,
              programme: typeof s.programme === "string" ? s.programme.trim() : aiProgramme,
              department: typeof s.department === "string" ? s.department.trim() : aiDepartment,
              degree: typeof s.degree === "string" ? s.degree.trim() : null,
              semester: typeof s.semester === "string" ? s.semester.trim() : aiSemester,
              academicYear:
                typeof s.academicYear === "string" ? s.academicYear.trim() : aiAcademicYear,
              credits: typeof s.credits === "number" && !isNaN(s.credits) ? s.credits : null,
              duration: typeof s.duration === "string" ? s.duration.trim() : null,
              lectureHours: typeof s.lectureHours === "string" ? s.lectureHours.trim() : null,
              practicalHours: typeof s.practicalHours === "string" ? s.practicalHours.trim() : null,
              description: typeof s.description === "string" ? s.description.trim() : null,
              objectives: Array.isArray(s.objectives)
                ? s.objectives.map((o) => String(o).trim()).filter(Boolean)
                : [],
              outcomes: Array.isArray(s.outcomes)
                ? s.outcomes.map((o) => String(o).trim()).filter(Boolean)
                : [],
              prerequisites: Array.isArray(s.prerequisites)
                ? s.prerequisites.map((p) => String(p).trim()).filter(Boolean)
                : [],
              examInfo:
                s.examInfo && typeof s.examInfo === "object"
                  ? (s.examInfo as ExaminationInfo)
                  : null,
              references: Array.isArray(s.references)
                ? s.references.map((r) => String(r).trim()).filter(Boolean)
                : [],
              practicalInfo: typeof s.practicalInfo === "string" ? s.practicalInfo.trim() : null,
              academicNotes: typeof s.academicNotes === "string" ? s.academicNotes.trim() : null,
              institution: aiInstitution,
              confidence: subSrc.confidence,
              needsVerification: (subSrc.confidence || 0) < 0.55 || Boolean(params.ocrUsed),
              sourceRef: subSrc,
              sections,
              units: sections,
            });
          }
        } catch {
          warnings.push("Some AI formatting could not be read cleanly; verified with built-in analysis.");
        }
      }
    }
  }

  const detInst = deterministicResult?.institution || {};
  const mergedInstitution: InstitutionInfo = {
    universityName: aiInstitution.universityName || detInst.universityName || null,
    collegeName:
      aiInstitution.collegeName ||
      aiInstitution.institutionName ||
      detInst.collegeName ||
      detInst.institutionName ||
      null,
    institutionName:
      aiInstitution.institutionName ||
      aiInstitution.collegeName ||
      detInst.institutionName ||
      detInst.collegeName ||
      null,
    department: aiInstitution.department || aiDepartment || detInst.department || null,
    academicYear: aiInstitution.academicYear || aiAcademicYear || detInst.academicYear || null,
    regulation: aiInstitution.regulation || detInst.regulation || null,
    programme: aiInstitution.programme || aiProgramme || detInst.programme || null,
    degree: aiInstitution.degree || detInst.degree || null,
  };

  const mergedAISubjects = mergeSubjectsAcrossChunks(aiSubjects);
  const fellBackToLocal = mergedAISubjects.length === 0;

  let finalSubjects = validateAndCorrectHierarchy(
    mergedAISubjects,
    deterministicResult,
    mergedInstitution,
    warnings
  );

  if (fellBackToLocal && deterministicResult) {
    finalSubjects = deterministicResult.subjects;
    usedProvider = "deterministic-nlp";
    usedModel = null;
  }

  let aiAvailability: AIAvailabilityStatus;
  let processingMethod: ProcessingMethodLabel;
  let friendlyNotice: string | null = null;

  if (!fellBackToLocal && usedProvider === "gemini") {
    aiAvailability = "gemini_active";
    processingMethod = "AI Semantic Analysis (Gemini)";
  } else if (hasAnyKey && (geminiFailed || fellBackToLocal)) {
    aiAvailability = "local_fallback";
    processingMethod = params.ocrUsed
      ? "Built-in Local Analysis + OCR"
      : "Built-in Local Document Analysis";
    friendlyNotice =
      geminiFailureKind === "quota_exceeded"
        ? "Your document was uploaded and parsed using Achievex's built-in local NLP engine while Gemini quota limits cool down."
        : "Your document was successfully uploaded and processed using Achievex's built-in local NLP engine.";
  } else {
    aiAvailability = "local_only";
    processingMethod = params.ocrUsed
      ? "Built-in Local Analysis + OCR"
      : "Built-in Local Document Analysis";
    friendlyNotice =
      "Your document was processed using Achievex's built-in local NLP analysis system.";
  }

  let confidenceSum = 0;
  let confidenceCount = 0;
  let totalSectionsCount = 0;

  for (const sub of finalSubjects) {
    sub.institution = mergedInstitution;
    sub.programme = sub.programme || mergedInstitution.programme;
    sub.department = sub.department || mergedInstitution.department;
    sub.degree = sub.degree || mergedInstitution.degree;
    sub.academicYear = sub.academicYear || mergedInstitution.academicYear;
    sub.semester = sub.semester || aiSemester || deterministicResult?.semester || null;

    totalSectionsCount += sub.sections.length;
    const seenTopicsGlobal = new Set<string>();
    for (const sec of sub.sections) {
      if (sec.topics.length === 0) {
        warnings.push(
          `Section "${sec.name}" in "${sub.name}" currently has 0 topics — please review or add topics.`
        );
        sub.needsVerification = true;
      }
      for (const t of sec.topics) {
        const key = t.name.trim().toLowerCase();
        if (seenTopicsGlobal.has(key)) {
          t.needsVerification = true;
        }
        seenTopicsGlobal.add(key);
        if (typeof t.confidence === "number") {
          confidenceSum += t.confidence;
          confidenceCount++;
        }
      }
    }
    sub.units = sub.sections;
  }

  if (finalSubjects.length === 0) {
    throw new Error(
      "Unable to detect structured academic subjects in this document. Your original file and extracted text are preserved so you can inspect or enter subjects manually."
    );
  }

  const allProgrammes = Array.from(
    new Set(
      [
        mergedInstitution.programme,
        ...(deterministicResult?.programmes || []),
        ...finalSubjects.map((s) => s.programme),
      ].filter((x): x is string => Boolean(x && x.trim()))
    )
  );
  const allDepartments = Array.from(
    new Set(
      [
        mergedInstitution.department,
        ...(deterministicResult?.departments || []),
        ...finalSubjects.map((s) => s.department),
      ].filter((x): x is string => Boolean(x && x.trim()))
    )
  );
  const allSemesters = Array.from(
    new Set(
      [
        ...(deterministicResult?.semesters || []),
        ...finalSubjects.map((s) => s.semester),
      ].filter((x): x is string => Boolean(x && x.trim()))
    )
  );

  const averageConfidence =
    confidenceCount > 0 ? Math.round((confidenceSum / confidenceCount) * 100) / 100 : 0.78;

  if (params.ocrUsed) {
    warnings.push(
      "OCR was used on scanned or image content — please verify extracted headings and numbers before saving."
    );
  }

  const uniqueWarnings = Array.from(new Set(warnings));

  return {
    institution: mergedInstitution,
    programme: allProgrammes[0] || mergedInstitution.programme || null,
    programmes: allProgrammes,
    department: allDepartments[0] || mergedInstitution.department || null,
    departments: allDepartments,
    semester: allSemesters[0] || aiSemester || deterministicResult?.semester || null,
    semesters: allSemesters,
    academicYear: mergedInstitution.academicYear || null,
    subjects: finalSubjects,
    warnings: uniqueWarnings,
    aiMetadata: {
      provider: usedProvider,
      model: usedModel,
      chunkCount: chunks.length,
      ocrUsed: Boolean(params.ocrUsed),
      processingMs: Date.now() - start,
      warnings: uniqueWarnings,
      averageConfidence,
      aiAvailability,
      processingMethod,
      friendlyNotice,
      extractedSubjectCount: finalSubjects.length,
      extractedSectionCount: totalSectionsCount,
    },
  };
}
