# API Reference (`src/app/api/**`)

All endpoints except `/api/auth/login`, `/api/auth/register`, and `/api/auth/logout` require a valid `prepai_session` HTTP-only cookie and return `401 { "error": "Unauthorized" }` if unauthenticated.

---

## 1. Authentication & Profile

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Creates a new `User` with hashed password (`bcryptjs`), sets `prepai_session` JWT cookie. |
| `POST` | `/api/auth/login` | Verifies email & password, sets `prepai_session` JWT cookie (`7d`). |
| `POST` | `/api/auth/logout` | Clears `prepai_session` cookie. |
| `GET` | `/api/auth/me` | Returns the currently authenticated user profile or `401`. |
| `GET` | `/api/profile` | Returns `{ user, stats: { subjectsCount, quizzesCount, materialsCount } }`. |
| `PUT` | `/api/profile` | Updates `name` and/or `studyHours`. |

---

## 2. Dashboard

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/dashboard` | Aggregates overall `performance`, `historicalPriorities`, `recommendations`, `pendingTasks` (today's or upcoming tasks), and `daysRemaining` to nearest upcoming exam. |

---

## 3. Subjects & Universal Syllabus Extraction

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/subjects` | Lists all user subjects with ordered `units` -> `topics`, counts (`unitsCount`, `topicsCount`, `materialsCount`, `quizzesCount`), and `daysRemaining`. |
| `POST` | `/api/subjects` | Creates a subject manually (`name`, `description`, `examDate`, `dailyStudyMinutes`, `targetScore`). |
| `GET` | `/api/subjects/[id]` | Fetches a single subject with full unit/topic tree. |
| `PUT` | `/api/subjects/[id]` | Updates subject details or appends a unit (`addUnit`) / topic (`addTopic`). |
| `DELETE` | `/api/subjects/[id]` | Deletes a subject and cascades units, topics, questions, quizzes, past papers, and plans. |
| `POST` | `/api/syllabus/extract` | Accepts `multipart/form-data` (`file` `.pdf`/`.txt`/`.md` up to 15 MB, or `text`) or JSON `{ text }`. Runs PDF extraction (if PDF), detects scanned/empty PDFs (`400`), and calls `parseSyllabusDocument()`. Returns `{ success, extractedTextLength, numPages, programme, department, semester, academicYear, subjects, syllabus }`. |
| `POST` | `/api/syllabus/confirm` | Persists student-reviewed/edited `subjects[]` (or legacy single-subject `{ units }`) to Prisma (`Subject`, `Unit`, `Topic`). Supports `updateMode`: `"create_new"`, `"replace"`, or `"append"`. Serializes metadata into `Subject.description` and subtopics into `Topic.description`. |

---

## 4. Study Materials

| Method | Endpoint | Query / Body | Description |
|---|---|---|---|
| `GET` | `/api/materials` | `?subjectId=&topicId=` | Lists uploaded study materials with linked subject and topic names. |
| `POST` | `/api/materials` | `multipart/form-data` (`file` PDF/text or `text`, `title`, `subjectId`, `topicId?`) or JSON (`subjectId`, `topicId?`, `title`, `content`/`text`) | Extracts text from PDF or plain text (minimum 10 chars) and saves `StudyMaterial`. |
| `DELETE` | `/api/materials` | `?id=` (or body) | Deletes a study material belonging to the user. |

---

## 5. Past Papers & Historical Intelligence

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/past-papers` | Lists past papers (`?subjectId=`) with question count, total marks, and mapped topics. |
| `POST` | `/api/past-papers` | Accepts PDF or pasted text (`subjectId`, `file` / `text`) and runs AI past paper extraction without saving until confirmed. |
| `DELETE` | `/api/past-papers` | Removes a saved past paper and its extracted questions. |
| `POST` | `/api/past-papers/confirm` | Saves reviewed past paper metadata and maps confirmed `PastPaperQuestion` rows to matching `Topic` records. |
| `GET` | `/api/past-papers/trends` | Computes multi-year recurring `QuestionPattern` analytics and correlates historical frequency with student topic accuracy (`?subjectId=`). |
| `POST` | `/api/past-papers/practice` | Generates a targeted quiz (`generateHistoricalPatternQuiz`) grounded in past paper questions for a given `subjectId` and `topicId`. |

---

## 6. Quizzes, Mistakes & Analytics

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/quiz/generate` | Generates a quiz for `subjectId` (and optional `topicId` or `unitId`), `difficulty` (`easy`/`medium`/`hard`), `count` (1–20), `questionType` (`mcq`/`true_false`/`short_answer`), grounded in `StudyMaterial` if available. |
| `GET` | `/api/quiz/[id]` | Retrieves quiz questions (parsed options, topic metadata) and up to 3 recent attempts. |
| `POST` | `/api/quiz/[id]` | Submits answers, scores attempt, stores `QuizAttempt` + `Answer` rows, and triggers `adaptStudyPlanAfterQuiz(user.id, quiz.subjectId)`. |
| `GET` | `/api/mistakes` | Aggregates all incorrect `Answer` rows grouped by `questionId` with `mistakeCount`, filterable by `subjectId`, `topicId`, `difficulty`. |
| `POST` | `/api/mistakes` | Supports generating targeted practice/review from mistakes. |
| `GET` | `/api/analytics` | Returns topic performance, `quizHistory`, cumulative `accuracyOverTime`, and per-subject performance breakdown (`?subjectId=`). |

---

## 7. Adaptive Study Plan

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/study-plan` | Returns latest `StudyPlan` (`?subjectId=`), `todayTasks`, `allTasks`, and completion progress percentage. |
| `POST` | `/api/study-plan` | Generates a new AI-calibrated study schedule (`subjectId`, `examDate?`, `availableHoursPerDay`, `preferredDays`) factoring in `calculateStudentPerformance()`. |
| `PATCH` | `/api/study-plan` | Updates `StudyTask` status (`pending`, `completed`, `skipped`) or task parameters. |

---

## 8. AI Tutor

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/tutor/conversations` | Lists all `TutorConversation` threads for the current user. |
| `POST` | `/api/tutor/conversations` | Creates a new conversation thread (`title`, `subjectId?`, `topicId?`). |
| `GET` | `/api/tutor/conversations/[id]` | Fetches conversation metadata and ordered `TutorMessage[]`. |
| `PATCH` | `/api/tutor/conversations/[id]` | Renames or updates a conversation thread. |
| `DELETE` | `/api/tutor/conversations/[id]` | Deletes a conversation and its messages. |
| `POST` | `/api/tutor` | Sends a student `query` (optional `topic`, `subjectId`, `conversationId`, `chatHistory`). Loads prior turns + relevant `StudyMaterial`, calls `explainConcept()`, and persists both user and assistant `TutorMessage` rows with citations, takeaways, and follow-up questions. |
