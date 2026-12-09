/**
 * Shared Academic Document & Syllabus Structure Types (client + server safe)
 */

export type SectionType =
  | "unit"
  | "module"
  | "chapter"
  | "section"
  | "part"
  | "block"
  | "theme"
  | "week"
  | "practical"
  | "laboratory"
  | "other";

export interface SourceReference {
  documentId?: string;
  filename?: string;
  pageNumber?: number | null;
  originalHeading?: string | null;
  originalText?: string | null;
  confidence?: number;
}

export interface InstitutionInfo {
  universityName?: string | null;
  collegeName?: string | null;
  institutionName?: string | null;
  department?: string | null;
  academicYear?: string | null;
  regulation?: string | null;
  programme?: string | null;
  degree?: string | null;
}

export interface ExaminationInfo {
  assessmentPatterns?: string[];
  examDuration?: string | null;
  maxMarks?: string | null;
  internalMarks?: string | null;
  externalMarks?: string | null;
  questionPaperPattern?: string | null;
  markDistribution?: string[];
}

export interface AcademicTopic {
  name: string;
  subtopics: string[];
  importantConcepts?: string[];
  description?: string | null;
  sourcePage?: number | null;
  confidence?: number;
  needsVerification?: boolean;
  sourceRef?: SourceReference | null;
}

export interface AcademicSection {
  name: string;
  type?: SectionType | string;
  unitNumber?: number | null;
  sourcePage?: number | null;
  order: number;
  topics: AcademicTopic[];
  confidence?: number;
  sourceRef?: SourceReference | null;
}

export interface AcademicSubjectExtraction {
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
  lectureHours?: string | null;
  practicalHours?: string | null;
  description?: string | null;
  objectives?: string[];
  outcomes?: string[];
  prerequisites?: string[];
  examInfo?: ExaminationInfo | null;
  references?: string[];
  practicalInfo?: string | null;
  academicNotes?: string | null;
  institution?: InstitutionInfo | null;
  confidence?: number;
  needsVerification?: boolean;
  sourceRef?: SourceReference | null;
  sections: AcademicSection[];
  units: AcademicSection[];
}

export interface DocumentPageSummary {
  pageNumber: number;
  label: string;
  text: string;
  extractionMethod: "text" | "table" | "ocr";
  confidence: number;
}

export type AIAvailabilityStatus =
  | "gemini_active"
  | "openai_fallback"
  | "local_fallback"
  | "local_only";

export type ProcessingMethodLabel =
  | "AI Semantic Analysis (Gemini)"
  | "AI Semantic Analysis (OpenAI Fallback)"
  | "Built-in Local Document Analysis"
  | "Built-in Local Analysis + OCR";

export interface AIMetadataSummary {
  provider: "gemini" | "openai" | "hybrid-nlp" | "deterministic-nlp";
  model?: string | null;
  chunkCount: number;
  ocrUsed: boolean;
  processingMs: number;
  warnings: string[];
  averageConfidence: number;
  aiAvailability?: AIAvailabilityStatus;
  processingMethod?: ProcessingMethodLabel;
  friendlyNotice?: string | null;
  extractedSubjectCount?: number;
  extractedSectionCount?: number;
}

export interface AnalyzedAcademicDocument {
  institution: InstitutionInfo;
  programme?: string | null;
  programmes?: string[];
  department?: string | null;
  departments?: string[];
  semester?: string | null;
  semesters?: string[];
  academicYear?: string | null;
  subjects: AcademicSubjectExtraction[];
  warnings: string[];
  aiMetadata: AIMetadataSummary;
}
