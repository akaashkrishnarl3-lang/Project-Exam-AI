# Architecture, Core Engines & Database Schema

## 1. High-Level System Architecture

PrepAI uses a monolithic full-stack Next.js App Router architecture where UI pages (React Client Components) communicate with authenticated JSON/multipart Route Handlers (`src/app/api/**`), backed by Prisma ORM + SQLite and a server-side AI service layer.

```text
Browser UI (Next.js Pages & Components)
   │
   ├── HTTP-only Cookie (`prepai_session` JWT, 7d expiry)
   ▼
Next.js App Router API Handlers (`src/app/api/**`)
   │
   ├── Auth Layer (`src/lib/auth.ts`: JWT + bcryptjs + getCurrentUser)
   ├── PDF Engine (`src/lib/pdf.ts`: pdf-parse v1/v2 + cleanPDFText + scanned check)
   ├── AI Service (`src/lib/ai/service.ts`: Gemini API + Deterministic Fallback Engine)
   ├── Performance Engine (`src/lib/performance.ts`: Mastery + Historical Priority + Plan Adaptation)
   ▼
Prisma ORM (`src/lib/prisma.ts`) ──► SQLite (`prisma/dev.db`)
```

---

## 2. Authentication & Session Model (`src/lib/auth.ts`)

- **Password Hashing:** `bcryptjs` with cost factor `10` (`hashPassword`, `verifyPassword`).
- **Session Token:** Signed JWT using `process.env.JWT_SECRET` (with a built-in development fallback key) and `7d` expiration (`signToken`, `verifyToken`).
- **Cookie Storage:** Stored in HTTP-only cookie named `prepai_session` (`AUTH_COOKIE_NAME`). `secure` is enabled when `NODE_ENV === "production"`.
- **Route Protection:** Every protected API handler calls `getCurrentUser()` which reads the cookie via `next/headers` (`cookies()`), verifies the JWT, and fetches `{ id, name, email, studyHours, createdAt }` from Prisma. All queries filter by `userId: user.id` to enforce ownership isolation.

---

## 3. Server-Side PDF Extraction (`src/lib/pdf.ts`)

`extractTextFromPDF(buffer: Buffer)` handles uploaded PDF buffers:
1. Validates non-empty buffer and `%PDF-` magic header.
2. Dynamically supports both **`pdf-parse` v2** (`new PDFParse({ data: buffer }).getText()`) and **v1** (`pdfModule(buffer)`).
3. Normalizes extracted text via `cleanPDFText(text)`:
   - Normalizes `\r\n`, `\r`, `\f` to `\n`.
   - Collapses 3+ consecutive blank lines to 2.
   - Replaces Unicode non-breaking/special whitespace with standard spaces.
4. **Scanned PDF Detection:** Strips pagination markers (e.g. `-- 1 of 5 --`) and flags `isScannedOrEmpty = textWithoutMarkers.length < 20`, allowing API routes to return a clear error rather than silently inserting dummy data.

---

## 4. Universal AI Service Layer (`src/lib/ai/service.ts`)

All AI keys stay strictly on the server. Each capability attempts a structured call to Google Gemini API (when `GEMINI_API_KEY` is configured) and falls back cleanly to a domain-independent deterministic/heuristic engine when offline or unconfigured:

### 4.1 Universal Syllabus Extraction (`parseSyllabusDocument`)
- **Domain-Agnostic Support:** Accepts Engineering, Medicine, Commerce, Law, Physics, Literature, History, Agriculture, Management, Mathematics, or any unseen discipline.
- **Multi-Subject Extraction:** Detects and separates multiple subjects within a single semester/programme syllabus document (`ExtractedSyllabus.subjects[]`).
- **Rich Metadata:** Extracts nullable `code`, `programme`, `department`, `degree`, `semester`, `academicYear`, `credits`, `duration`, `description`, `objectives[]`, `outcomes[]`, `prerequisites[]`.
- **Flexible Hierarchy:** Preserves actual document terminology (`unit`, `module`, `chapter`, `section`, `part`, `block`, `theme`, `practical`, `laboratory`, `other`) in `sections[]` (mirrored to `units[]` for full backward compatibility).
- **Subtopics:** Preserves subtopic arrays under each `ExtractedTopic`.
- **Validation (`validateAndSanitizeSyllabus`):** Sanitizes LLM or fallback JSON without rejecting valid documents that omit subject codes, credits, or explicit unit headings (falls back to `"Course Curriculum"` when topics appear without section headings).
- **Deterministic Parser (`extractSyllabusFromTextDeterministically`):** Multi-phase heading/indentation/metadata parser supporting Markdown (`#`, `##`, `###`), Roman numerals, numbered headers, bullet lists, and inline comma-separated topic lists.

### 4.2 Other AI Capabilities in `src/lib/ai/service.ts`
- `generateQuestions`: Generates `mcq`, `true_false`, and `short_answer` items grounded in optional `materialContext`, using discipline-neutral fallback templates if AI is unavailable.
- `generateStudyPlan`: Schedules `learn`, `revise`, `practice`, and `mock_test` tasks across days up to the exam date.
- `explainConcept`: Generates structured tutor answers (`answer`, `isGroundedInMaterial`, `citedSources`, `keyTakeaways`, `followUpQuestions`) grounded in `StudyMaterial` records.
- `analyzePastPaper`, `identifyQuestionPatterns`, `generateHistoricalPatternQuiz`: Extracts questions from uploaded past exam papers, maps them to syllabus topics, identifies multi-year trends, and synthesizes exam-style practice questions.

---

## 5. Performance & Adaptive Plan Engine (`src/lib/performance.ts`)

### Mastery Classification (`PERFORMANCE_THRESHOLDS`)
| Accuracy | Status |
|---|---|
| `<= 49%` | `weak` |
| `50% – 69%` | `needs_improvement` |
| `70% – 84%` | `good` |
| `>= 85%` | `strong` |

### Historical Exam Priority (`calculateHistoricalExamPriority`)
Combines **past paper topic appearance ratio** (`>= 0.6` High, `>= 0.3` Medium, `< 0.3` Low) with **student accuracy**:
- Low accuracy (`< 50%`) + Medium/High historical frequency → **High Priority**
- High accuracy (`>= 85%`) + High historical frequency → **Medium Priority** (prevents over-studying already mastered topics)

### Automatic Study Plan Adaptation (`adaptStudyPlanAfterQuiz`)
Triggered automatically on `POST /api/quiz/[id]`:
- Pending tasks on `weak` or `High` historical priority topics are upgraded to `priority: "high"` and `duration >= 45` minutes.
- Pending tasks on `strong` topics are downgraded to `priority: "low"`, `taskType: "revise"`, and `duration <= 20` minutes.

---

## 6. Database Schema (`prisma/schema.prisma`)

Provider: `sqlite` (`url = env("DATABASE_URL")`).

| Model | Purpose | Key Fields & Relations |
|---|---|---|
| `User` | Student account | `id`, `name`, `email` (unique), `passwordHash`, `studyHours` (`2.0`) |
| `Subject` | Course/Subject | `id`, `userId`, `name`, `description` (stores serialized metadata line + notes), `examDate`, `dailyStudyMinutes` (`60`), `targetScore` (`85`) |
| `Unit` | Syllabus Section (Unit/Module/Chapter/etc.) | `id`, `subjectId`, `name` (verbatim section heading), `order` |
| `Topic` | Curriculum Topic | `id`, `unitId`, `name`, `description` (can store `Subtopics: ...`), `order` |
| `StudyMaterial` | Uploaded notes / PDFs | `id`, `userId`, `subjectId`, `topicId?`, `filename`, `fileType`, `extractedText`, `summary?` |
| `PastPaper` | Uploaded historical exam paper | `id`, `userId`, `subjectId`, `title`, `examYear?`, `examDate?`, `filename`, `extractedText`, `processingStatus` |
| `PastPaperQuestion` | Extracted exam question | `id`, `pastPaperId`, `questionText`, `questionType`, `marks`, `unitId?`, `topicId?`, `difficulty`, `normalizedQuestion?` |
| `QuestionPattern` | Cross-year recurring topic pattern | `id`, `subjectId`, `topicId?`, `patternType`, `description`, `frequency`, `yearsAppeared` (JSON string), `evidence` |
| `Question` | Quiz bank item | `id`, `subjectId`, `topicId`, `sourceMaterialId?`, `sourcePatternId?`, `questionText`, `type`, `difficulty`, `options` (JSON array), `correctAnswer`, `explanation` |
| `Quiz` | Generated quiz container | `id`, `userId`, `subjectId`, `title`, `QuizQuestion[]` |
| `QuizQuestion` | Ordered Quiz ↔ Question join | `quizId`, `questionId`, `order` (`@@unique([quizId, questionId])`) |
| `QuizAttempt` | Student attempt session | `id`, `userId`, `quizId`, `score`, `totalQuestions`, `startedAt`, `completedAt?` |
| `Answer` | Per-question submission | `id`, `attemptId`, `questionId`, `selectedAnswer`, `isCorrect`, `timeTaken?` |
| `StudyPlan` | Subject study schedule | `id`, `userId`, `subjectId`, `examDate?`, `availableHoursPerDay` (`2.0`), `preferredDays` |
| `StudyTask` | Scheduled study activity | `id`, `studyPlanId`, `topicId`, `title`, `date`, `duration`, `taskType`, `priority`, `status` |
| `TutorConversation` | AI Tutor thread | `id`, `userId`, `title`, `subjectId?`, `topicId?` |
| `TutorMessage` | Chat turn in thread | `id`, `conversationId`, `role`, `content`, `isGroundedInMaterial`, `citedSources?`, `keyTakeaways?`, `followUpQuestions?` |

All user-owned relations use `onDelete: Cascade` (or `SetNull` for optional links such as `topicId`), ensuring clean data deletion when removing subjects, past papers, or conversations.
