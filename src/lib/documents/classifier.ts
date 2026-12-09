/**
 * Academic Line & Entity Classifier for PrepAI
 * Distinguishes University / Institution / Programme / Department / Regulation /
 * Academic Year / Semester / Course Code / Subject / Unit / Metadata headings
 * across arbitrary university syllabi and academic disciplines without hardcoding
 * specific subject names.
 */

export type AcademicEntityKind =
  | "university"
  | "institution"
  | "programme_and_department"
  | "programme"
  | "department"
  | "regulation"
  | "academic_year"
  | "semester"
  | "document_banner"
  | "unit"
  | "metadata_header"
  | "subject_explicit"
  | "subject_code_only"
  | "subject_with_code"
  | "subject_table_row"
  | "other";

export interface ClassifiedAcademicLine {
  kind: AcademicEntityKind;
  programme?: string | null;
  degree?: string | null;
  department?: string | null;
  universityName?: string | null;
  institutionName?: string | null;
  regulation?: string | null;
  academicYear?: string | null;
  semester?: string | null;
  semesterNumber?: number | null;
  subjectName?: string | null;
  courseCode?: string | null;
  credits?: number | null;
  unitNumber?: number | null;
  unitTitle?: string | null;
}

const DEGREE_PATTERN =
  /\b(b\.?\s*tech|b\.?\s*e\.?|b\.?\s*sc\.?|b\.?\s*com\.?|b\.?\s*a\.?|m\.?\s*tech|m\.?\s*e\.?|m\.?\s*sc\.?|m\.?\s*com\.?|m\.?\s*a\.?|m\.?\s*b\.?\s*a\.?|m\.?\s*c\.?\s*a\.?|b\.?\s*b\.?\s*a\.?|b\.?\s*c\.?\s*a\.?|m\.?\s*b\.?\s*b\.?\s*s\.?|b\.?\s*d\.?\s*s\.?|b\.?\s*pharm\.?|m\.?\s*pharm\.?|ll\.?\s*b\.?|ll\.?\s*m\.?|b\.?\s*arch\.?|b\.?\s*ed\.?|m\.?\s*ed\.?|ph\.?\s*d\.?|bachelor\s+of\s+[a-z\s]+|master\s+of\s+[a-z\s]+|diploma\s+in\s+[a-z\s]+)\b/i;

const DEPARTMENT_SUFFIX_PATTERN =
  /\b(computer science(?:\s*(?:&|and)\s*engineering)?|information technology|mechanical engineering|civil engineering|electrical(?:\s*(?:&|and)\s*electronics)? engineering|electronics(?:\s*(?:&|and)\s*communication)? engineering|chemical engineering|aerospace engineering|biomedical engineering|artificial intelligence(?:\s*(?:&|and)\s*(?:data science|machine learning))?|business administration|computer applications|commerce(?:\s*(?:&|and)\s*(?:finance|management))|medical sciences|legal studies|management studies|humanities(?:\s*(?:&|and)\s*social sciences)?|applied sciences)\b/i;

const STANDALONE_DISCIPLINE_PATTERN =
  /^(?:commerce|economics|law|nursing|pharmacy|biotechnology|data science)(?:\s*(?:department|dept\.?|syllabus|curriculum))?$/i;

const UNIVERSITY_PATTERN =
  /\b(university|institute of technology|technical university|technological university|national institute|autonomous college)\b/i;

const INSTITUTION_PATTERN =
  /^(?:college|institute|institution|school\s+of|faculty\s+of)\s*[:\-–]/i;

const COURSE_CODE_REGEX = /\b([A-Z]{2,7}\s*[-/]?\s*\d{2,4}[A-Z]?|\d{2}[A-Z]{2,5}\d{2,4}[A-Z]?)\b/;

export function parseRomanOrInt(token: string | undefined | null): number | null {
  if (!token) return null;
  const clean = token.trim().toUpperCase();
  if (/^\d+$/.test(clean)) return parseInt(clean, 10);

  const wordMap: Record<string, number> = {
    ONE: 1, FIRST: 1, TWO: 2, SECOND: 2, THREE: 3, THIRD: 3,
    FOUR: 4, FOURTH: 4, FIVE: 5, FIFTH: 5, SIX: 6, SIXTH: 6,
    SEVEN: 7, SEVENTH: 7, EIGHT: 8, EIGHTH: 8, NINE: 9, NINTH: 9, TEN: 10, TENTH: 10,
  };
  if (wordMap[clean]) return wordMap[clean];

  const romanMap: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };
  if (/^[IVXL]+$/.test(clean)) {
    let total = 0;
    for (let i = 0; i < clean.length; i++) {
      const curr = romanMap[clean[i]] || 0;
      const next = romanMap[clean[i + 1]] || 0;
      total += curr < next ? -curr : curr;
    }
    return total > 0 ? total : null;
  }
  return null;
}

export function normalizeSemesterLabel(raw: string): { label: string; number: number | null } {
  const trimmed = raw
    .replace(/^(?:semester|sem)\s*[:\-–]?\s*/i, "")
    .replace(/\s*(?:semester|sem)$/i, "")
    .trim();
  const num = parseRomanOrInt(trimmed);
  if (num !== null) {
    return { label: `Semester ${num}`, number: num };
  }
  return {
    label: /^semester\b/i.test(raw) ? raw.trim() : `Semester ${trimmed}`,
    number: null,
  };
}

/**
 * Determine whether a candidate title is actually a Programme, Department, University,
 * or Academic Banner rather than an actual subject/course.
 */
export function isProgrammeOrDepartmentText(title: string): boolean {
  const clean = title.trim();
  if (!clean) return false;
  if (COURSE_CODE_REGEX.test(clean)) return false;

  if (
    /^(?:department|dept\.?|faculty|school|programme|program|degree|curriculum|syllabus)\s+(?:of|for)\b/i.test(
      clean
    )
  ) {
    return true;
  }
  if (DEGREE_PATTERN.test(clean) && clean.length < 110) {
    return true;
  }
  if (
    (DEPARTMENT_SUFFIX_PATTERN.test(clean) || STANDALONE_DISCIPLINE_PATTERN.test(clean)) &&
    clean.length < 95 &&
    !/^(?:introduction|principles|fundamentals|advanced|topics|subject|course|clinical|corporate|applied)\b/i.test(
      clean
    )
  ) {
    return true;
  }
  if (UNIVERSITY_PATTERN.test(clean) && clean.length < 110) {
    return true;
  }
  return false;
}

export function extractCodeAndSubjectFromHeading(text: string): {
  code: string | null;
  subjectName: string | null;
} {
  const clean = text.replace(/^#{1,4}\s*/, "").trim();

  // Pattern 1: Prefix Subject/Course/Paper: ...
  const prefixMatch = clean.match(
    /^(?:subject|course|paper|subject\s*name|course\s*name|course\s*title|paper\s*title)\s*[:\-–]\s*(.+)$/i
  );
  if (prefixMatch) {
    const inner = prefixMatch[1].trim();
    const trailingCode = inner.match(/^(.+?)\s*[\(\[]\s*([A-Z0-9\-\/]{4,12})\s*[\)\]]$/);
    if (trailingCode) {
      return { subjectName: trailingCode[1].trim(), code: trailingCode[2].trim() };
    }
    const leadingCode = inner.match(/^([A-Z]{2,7}\s*[-/]?\s*\d{2,4}[A-Z]?)\s*[:\-–\s]+\s*(.+)$/);
    if (leadingCode) {
      return { code: leadingCode[1].trim(), subjectName: leadingCode[2].trim() };
    }
    return { code: null, subjectName: inner };
  }

  // Pattern 2: CODE: Subject Name or CODE - Subject Name or CODE Subject Name
  const codeLead = clean.match(
    /^([A-Z]{2,7}\s*[-/]?\s*\d{2,4}[A-Z]?|\d{2}[A-Z]{2,5}\d{2,4}[A-Z]?)\s*(?:[:\-–|]\s*|\s+)([A-Za-z][A-Za-z0-9\s,&\-()'\/:]{2,110})$/
  );
  if (
    codeLead &&
    !/^(?:unit|module|chapter|section|part|co|clo|po)\b/i.test(codeLead[1]) &&
    !/^(?:semester|credits|hours)\b/i.test(codeLead[2])
  ) {
    return { code: codeLead[1].trim(), subjectName: codeLead[2].trim() };
  }

  // Pattern 3: Subject Name (CODE) or Subject Name [CODE]
  const codeTrail = clean.match(
    /^([A-Za-z][A-Za-z0-9\s,&\-()'\/]{2,110})\s*[\(\[]\s*([A-Z]{2,7}\s*[-/]?\s*\d{2,4}[A-Z]?|\d{2}[A-Z]{2,5}\d{2,4}[A-Z]?)\s*[\)\]]$/
  );
  if (codeTrail && !isProgrammeOrDepartmentText(codeTrail[1])) {
    return { subjectName: codeTrail[1].trim(), code: codeTrail[2].trim() };
  }

  // Pattern 4: Subject Name - CODE or Subject Name CODE (e.g. when PDF extraction strips parentheses)
  const codeTrailBare = clean.match(
    /^([A-Za-z][A-Za-z0-9\s,&\-()'\/]{2,110}?)\s*(?:[:\-–|]\s*|\s+)([A-Z]{2,7}\s*[-/]?\s*\d{2,4}[A-Z]?|\d{2}[A-Z]{2,5}\d{2,4}[A-Z]?)$/
  );
  if (
    codeTrailBare &&
    !isProgrammeOrDepartmentText(codeTrailBare[1]) &&
    !/^(?:code|course\s*code|subject\s*code|paper\s*code|regulation|scheme|page|unit|module|chapter|semester|year)\b/i.test(
      codeTrailBare[1].trim()
    )
  ) {
    return { subjectName: codeTrailBare[1].trim(), code: codeTrailBare[2].trim() };
  }

  return { code: null, subjectName: null };
}

export function classifyAcademicLine(rawLine: string): ClassifiedAcademicLine {
  const line = rawLine.replace(/^\*{1,2}(.*?)\*{1,2}:?/, "$1:").trim();
  const noMd = line.replace(/^#{1,4}\s*/, "").trim();

  // 1. Metadata section headings (Outcomes, Objectives, Books, Exam pattern)
  if (
    /^(?:course\s*objectives?|objectives?|course\s*outcomes?|learning\s*outcomes?|expected\s*outcomes?|outcomes?|text\s*books?|recommended\s*books?|reference\s*books?|references|suggested\s*readings?|bibliography|examination\s*pattern|question\s*paper\s*pattern|assessment\s*pattern|evaluation\s*scheme|mark\s*distribution|practical\s*components?|laboratory\s*(?:work|experiments?)|list\s*of\s*experiments)\s*[:\-–]?$/i.test(
      noMd
    )
  ) {
    return { kind: "metadata_header" };
  }

  // 2. Unit / Module / Chapter headings
  const unitMatch = noMd.match(
    /^(?:unit|module|chapter|part|section|block|theme|week|practical|laboratory|lab)\s*[-–.]?\s*([0-9ivx]+|one|two|three|four|five|six|seven|eight|nine|ten|[a-f])?\s*[:\-–\s]*(.*)$/i
  );
  if (unitMatch && (unitMatch[1] || unitMatch[2]) && noMd.length < 150) {
    return {
      kind: "unit",
      unitNumber: parseRomanOrInt(unitMatch[1]),
      unitTitle: noMd,
    };
  }

  // 3. Explicit Semester heading (e.g., "Semester: III", "SEMESTER - III", "Third Semester", "Sem 4")
  const semExplicit = noMd.match(
    /^(?:semester|sem)\s*[:\-–]?\s*([0-9ivx]+|first|second|third|fourth|fifth|sixth|seventh|eighth)\b(?:\s*[-–|].*)?$/i
  );
  const semOrd = noMd.match(
    /^([0-9ivx]+|first|second|third|fourth|fifth|sixth|seventh|eighth)\s+(?:semester|sem)\b/i
  );
  if (semExplicit || semOrd) {
    const token = (semExplicit?.[1] || semOrd?.[1] || "").trim();
    const norm = normalizeSemesterLabel(token);
    return {
      kind: "semester",
      semester: norm.label,
      semesterNumber: norm.number,
    };
  }

  // 4. Explicit University / Institution
  const univExp = noMd.match(/^university(?:\s+name)?\s*[:\-–]\s*(.+)$/i);
  if (univExp) {
    return { kind: "university", universityName: univExp[1].trim() };
  }
  if (UNIVERSITY_PATTERN.test(noMd) && noMd.length < 120 && !noMd.includes("|")) {
    return { kind: "university", universityName: noMd };
  }
  const instExp = noMd.match(INSTITUTION_PATTERN);
  if (instExp) {
    const val = noMd.replace(INSTITUTION_PATTERN, "").trim();
    if (/^school\s+of\b|^faculty\s+of\b/i.test(noMd)) {
      return { kind: "department", department: noMd };
    }
    return { kind: "institution", institutionName: val };
  }

  // 5. Regulation / Academic Year
  const regMatch = noMd.match(/^(?:regulation|curriculum\s*regulation|scheme)\s*[:\-–]\s*(.+)$/i);
  if (regMatch) {
    return { kind: "regulation", regulation: regMatch[1].trim() };
  }
  if (/^(?:regulations?\s*\d{4}|r[-\s]?\d{2,4}|cbcs\s+scheme)$/i.test(noMd)) {
    return { kind: "regulation", regulation: noMd };
  }
  const yearMatch = noMd.match(/^(?:academic\s*year|session|year\s*of\s*study)\s*[:\-–]\s*(.+)$/i);
  if (yearMatch) {
    return { kind: "academic_year", academicYear: yearMatch[1].trim() };
  }

  // 6. Programme + Department (e.g. "B.TECH COMPUTER SCIENCE AND ENGINEERING" or "Programme: B.Tech CSE")
  const progExp = noMd.match(/^(?:programme|program|degree)\s*[:\-–]\s*(.+)$/i);
  if (progExp) {
    const val = progExp[1].trim();
    const degMatch = val.match(DEGREE_PATTERN);
    const deptMatch = val.match(DEPARTMENT_SUFFIX_PATTERN);
    if (degMatch && deptMatch) {
      return {
        kind: "programme_and_department",
        programme: degMatch[0].trim(),
        degree: degMatch[0].trim(),
        department: deptMatch[0].trim(),
      };
    }
    return { kind: "programme", programme: val, degree: degMatch?.[0]?.trim() || val };
  }

  const deptExp = noMd.match(/^(?:department|dept\.?|branch|discipline)\s*(?:of)?\s*[:\-–]\s*(.+)$/i);
  if (deptExp) {
    return { kind: "department", department: deptExp[1].trim() };
  }
  const deptOf = noMd.match(/^(?:department|dept\.?)\s+of\s+(.+)$/i);
  if (deptOf && noMd.length < 110) {
    return { kind: "department", department: deptOf[1].trim() };
  }

  // Combined unprefixed line like "B.TECH COMPUTER SCIENCE AND ENGINEERING"
  if (!COURSE_CODE_REGEX.test(noMd) && DEGREE_PATTERN.test(noMd) && noMd.length < 120) {
    const degMatch = noMd.match(DEGREE_PATTERN)!;
    const afterDeg = noMd
      .slice((degMatch.index || 0) + degMatch[0].length)
      .replace(/^[\s\-–:,]+(?:in|of)?\s*/i, "")
      .trim();
    const deptMatch = noMd.match(DEPARTMENT_SUFFIX_PATTERN);
    const dept = deptMatch?.[0]?.trim() || (afterDeg.length >= 4 && !/syllabus|curriculum/i.test(afterDeg) ? afterDeg : null);

    if (dept) {
      return {
        kind: "programme_and_department",
        programme: degMatch[0].trim(),
        degree: degMatch[0].trim(),
        department: dept,
      };
    }
    return {
      kind: "programme",
      programme: noMd,
      degree: degMatch[0].trim(),
    };
  }

  // Standalone unprefixed department line like "COMPUTER SCIENCE AND ENGINEERING"
  if (
    !COURSE_CODE_REGEX.test(noMd) &&
    (DEPARTMENT_SUFFIX_PATTERN.test(noMd) || STANDALONE_DISCIPLINE_PATTERN.test(noMd)) &&
    noMd.length < 90 &&
    !/^(?:introduction|principles|fundamentals|advanced|topics|subject|course|clinical|corporate|applied)\b/i.test(
      noMd
    )
  ) {
    const cleanDept = noMd.replace(/\s*(?:syllabus|curriculum|department|dept\.?)\s*$/i, "").trim();
    if (cleanDept.length >= 3) {
      return { kind: "department", department: cleanDept };
    }
  }

  // 7. Generic syllabus banner lines ("Curriculum and Syllabi", "Detailed Syllabus", "Course Structure")
  if (
    /^(?:detailed\s+)?(?:syllabus|curriculum|course\s*structure|scheme\s*of\s*examination|list\s*of\s*subjects|subjects?\s*offered)\s*[:\-–]?$/i.test(
      noMd
    )
  ) {
    return { kind: "document_banner" };
  }

  // 8. Standalone Course Code line (for 2-line split headers: line N="CS301", line N+1="Operating Systems")
  const codeOnlyExp = noMd.match(/^(?:subject\s*code|course\s*code|paper\s*code|code)\s*[:\-–]\s*([A-Za-z0-9\-\/]+)$/i);
  if (codeOnlyExp) {
    return { kind: "subject_code_only", courseCode: codeOnlyExp[1].trim() };
  }
  if (/^[A-Z]{2,7}[-/]?\d{2,4}[A-Z]?$/.test(noMd)) {
    return { kind: "subject_code_only", courseCode: noMd };
  }

  // 9. Explicit Subject / Course / Paper or Combined Code + Subject Name
  const extracted = extractCodeAndSubjectFromHeading(line);
  if (extracted.subjectName) {
    if (!extracted.code && isProgrammeOrDepartmentText(extracted.subjectName)) {
      return classifyAcademicLine(extracted.subjectName);
    }
    if (
      extracted.code &&
      (/^(?:department|dept\.?|faculty|school|programme|program)\s+(?:of|for)\b/i.test(
        extracted.subjectName
      ) ||
        DEGREE_PATTERN.test(extracted.subjectName))
    ) {
      return classifyAcademicLine(extracted.subjectName);
    }
    return {
      kind: extracted.code ? "subject_with_code" : "subject_explicit",
      subjectName: extracted.subjectName,
      courseCode: extracted.code,
    };
  }

  // 10. Table row containing Course Code + Subject Name (+ optional credits)
  if (noMd.includes(" | ")) {
    const cells = noMd.split(" | ").map((c) => c.trim()).filter(Boolean);
    const codeIdx = cells.findIndex((c) =>
      /^(?:[A-Z]{2,7}[-/]?\d{2,4}[A-Z]?|\d{2}[A-Z]{2,5}\d{2,4}[A-Z]?)$/.test(c)
    );
    if (codeIdx !== -1 && cells[codeIdx + 1] && cells[codeIdx + 1].length >= 3) {
      const candidateName = cells[codeIdx + 1];
      if (!isProgrammeOrDepartmentText(candidateName)) {
        const lastNum = parseFloat(cells[cells.length - 1]);
        const credits = !isNaN(lastNum) && lastNum > 0 && lastNum <= 20 ? lastNum : null;
        return {
          kind: "subject_table_row",
          courseCode: cells[codeIdx],
          subjectName: candidateName,
          credits,
        };
      }
    }
  }

  return { kind: "other" };
}
