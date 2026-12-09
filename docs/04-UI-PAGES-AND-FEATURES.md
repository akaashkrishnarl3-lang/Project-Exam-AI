# UI Pages, Components & Universal Syllabus Workflow

## 1. Application Routes (`src/app/**`)

| Route | Page Purpose |
|---|---|
| `/` | Public landing page introducing PrepAI capabilities and sign-in/sign-up links. |
| `/login` | Student login form (`/api/auth/login`). |
| `/signup` | New student registration form (`/api/auth/register`). |
| `/dashboard` | Central overview: overall accuracy, streak, exam countdown, today's adaptive tasks, historical exam priority alerts, and personalized recommendations. |
| `/subjects` | Subject management: create/delete subjects, open `SyllabusImportModal`, inline add sections/units & topics, view metadata badges (`Code`, `Semester`, `Credits`, `Programme`), subtopic chips, and adaptive section counts (`Modules`, `Chapters`, `Units`, `Sections`). |
| `/syllabus` | Dedicated Universal AI Syllabus Extraction workspace + Subject-wise Curriculum Tree (synchronized with `/subjects` using the same database source of truth). |
| `/materials` | Upload `.pdf`/text notes or paste lecture content linked to a subject and optional topic. |
| `/past-papers` | Upload past exam papers (`.pdf`/text), review extracted questions & topic mappings, and save to database. |
| `/past-papers/trends` | Visualize historical topic frequency vs. personal accuracy across uploaded exam years using charts and priority tables. |
| `/past-papers/practice` | Generate practice quizzes specifically modeled on historical exam question patterns. |
| `/quiz/generate` | Configure and launch AI quizzes by subject, unit/topic, difficulty, question type, and count. |
| `/quiz/[id]` | Interactive timed/untimed quiz runner with instant grading, confetti feedback, answer explanations, and automatic study plan recalibration. |
| `/study-plan` | Generate, inspect, and mark completion of adaptive daily study tasks (`learn`, `revise`, `practice`, `mock_test`). |
| `/mistakes` | Review recurring wrong answers filtered by subject, topic, or difficulty with full explanations. |
| `/analytics` | Charts (Recharts) for accuracy over time, subject comparison, and topic mastery classification. |
| `/tutor` | Multi-conversation AI Tutor chat sidebar + grounded responses showing cited study materials, key takeaways, and follow-up prompts. |
| `/profile` | Manage student name and default daily study hours. |

---

## 2. Shared UI Components (`src/components/`)

- **`DashboardLayout.tsx`**: Responsive authenticated shell combining the `Sidebar`, `Header`, and main scrollable workspace.
- **`Sidebar.tsx`**: Persistent navigation menu across all 11 core Study Portal routes plus the Adaptive Engine status card.
- **`Header.tsx`**: Top bar with mobile menu drawer trigger and quick session actions.
- **`SyllabusImportModal.tsx`**: Reusable modal available from `/subjects` providing full Universal AI Syllabus Extraction, multi-subject tabbed review & editing, and DB confirmation.

---

## 3. Universal AI Syllabus Extraction Workflow (`/syllabus` & `SyllabusImportModal`)

Designed to support **any academic discipline worldwide** without fixed CS templates:

1. **Input Ingestion:**
   - **File Upload:** Drag-and-drop or file picker for `.pdf`, `.txt`, and `.md` up to 15 MB.
   - **Paste Text:** Raw text area accepting Markdown headings (`#`, `##`), Roman numerals (`UNIT I`), module/chapter headings (`MODULE 1`, `CHAPTER 2`, `SECTION A`, `PART I`), numbered lists (`1.1`), bullet lists, and mixed formatting.
2. **Server-Side Extraction (`POST /api/syllabus/extract`):**
   - Extracts text cleanly from PDFs (`pdf-parse`) and checks for scanned/image-only PDFs (returning an explicit message instead of dummy fallback data).
   - Sends normalized text to Gemini API (or deterministic multi-phase fallback parser when offline).
   - Identifies **one or multiple subjects** separately without mixing topics across subjects.
3. **Interactive Review & Edit Workspace:**
   - **Multi-Subject Switcher:** Switch between extracted subjects via tabs, or add a subject manually (`+ Add Subject`).
   - **Metadata Editor:** Edit `Subject Name`, `Code`, `Semester`, `Credits`, `Programme`, and `Department` (all optional/nullable).
   - **Existing Subject Handling:** Automatically detects matching saved subjects and allows choosing `Create New`, `Replace Existing`, or `Append`.
   - **Section & Hierarchy Controls:** Displays preserved section type badges (`unit`, `module`, `chapter`, `section`, `part`, `practical`, `laboratory`, etc.), warns when a section has 0 extracted topics (uncertain extraction indicator), and lets students edit section titles, **Move Up/Down**, **Add Section**, or **Delete Section**.
   - **Topic & Subtopic Controls:** Edit topic names, **Move Up/Down**, **Add Topic**, **Delete Topic**, and add/remove **Subtopic chips**.
4. **Confirmation & Synchronized Display (`POST /api/syllabus/confirm`):**
   - Saves to `Subject`, `Unit`, and `Topic` tables.
   - Encodes metadata into `Subject.description` and subtopics into `Topic.description` (`Subtopics: ...`).
   - Both `/syllabus` and `/subjects` parse metadata into badges, show adaptive labels (`3 Modules`, `4 Chapters`, `5 Units`), and render subtopic chips under each topic card.
