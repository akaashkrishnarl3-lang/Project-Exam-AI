# PrepAI — Project Overview & Technical Documentation

**Package Name:** `prepai`  
**Version:** `0.1.0`  
**Framework:** Next.js `16.3.8` (App Router) + React `19.2.8` + TypeScript `5`  
**ORM & Database:** Prisma `6.4.0` with SQLite (`prisma/dev.db`)  
**Styling & Visualization:** Tailwind CSS v4 (`@tailwindcss/postcss`), Lucide React (`1.50.0`), Recharts (`3.10.1`)

---

## 1. Executive Summary

**PrepAI** is an adaptive AI-powered exam preparation platform built with Next.js and Prisma. It enables students across any academic discipline (Engineering, Medicine, Law, Commerce, Humanities, Sciences, Mathematics, Management, etc.) to:

1. **Extract & Structure Universal Syllabi** — Upload `.pdf`, `.txt`, or `.md` syllabi or paste raw syllabus text. PrepAI extracts subjects, metadata (codes, semesters, credits, programmes, departments, objectives, outcomes), flexible section hierarchies (`Unit`, `Module`, `Chapter`, `Section`, `Part`, `Practical`, `Laboratory`, etc.), topics, and subtopics without enforcing Computer Science assumptions or dummy templates.
2. **Manage Subjects & Curriculum Trees** — Browse and edit subject hierarchies on `/subjects` and `/syllabus`, track exam countdowns, daily study minutes, and target scores.
3. **Upload Study Materials** — Store lecture notes and reference PDFs/text linked to subjects and topics for grounded AI tutoring and question generation.
4. **Analyze Past Exam Papers & Historical Trends** — Upload past examination papers to extract questions, map them to syllabus topics, detect recurring concepts/patterns across years, calculate personalized historical exam priority, and launch targeted pattern practice quizzes.
5. **Generate & Take AI Quizzes** — Generate MCQs, True/False, and Short Answer quizzes at Easy/Medium/Hard difficulty grounded in uploaded materials and syllabus topics.
6. **Review Mistakes & Analytics** — Track repeated mistakes, topic accuracy classifications (`weak`, `needs_improvement`, `good`, `strong`), study streaks, chronological accuracy progression, and subject comparisons.
7. **Adaptive Study Planning** — Automatically build day-by-day study schedules (`learn`, `revise`, `practice`, `mock_test`, `past_paper_practice`) that re-prioritize tasks automatically after every quiz submission.
8. **Persistent AI Tutor** — Multi-turn AI tutor conversations persisted per user/subject/topic, grounded in uploaded study materials with cited sources, key takeaways, and follow-up questions.

---

## 2. Technology Stack

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| **Frontend & SSR** | Next.js (App Router) | `16.3.8` | Pages, layouts, and API Route Handlers |
| **UI Library** | React / React DOM | `19.2.8` | Interactive client components |
| **Language** | TypeScript | `^5` | End-to-end type safety |
| **Styling** | Tailwind CSS + `clsx` + `tailwind-merge` | `^4` | Responsive dark-glass UI design |
| **Charts** | Recharts | `^3.10.1` | Analytics & past paper trend charts |
| **Icons** | Lucide React | `^1.50.0` | UI iconography |
| **Effects** | `canvas-confetti` | `^1.9.4` | Quiz completion celebration |
| **Database ORM** | Prisma (`@prisma/client`, `prisma`) | `6.4.0` | Schema management & SQLite queries |
| **PDF Parsing** | `pdf-parse` | `^2.4.5` | Server-side PDF text extraction |
| **Authentication** | `jsonwebtoken` + `bcryptjs` | `^9.0.3` / `^3.0.3` | Password hashing & 7-day HTTP-only JWT sessions |
| **AI Providers** | Google Gemini API (with deterministic local fallback) | Server-side `fetch` | Universal syllabus parsing, quizzes, past papers, tutor, study plans |

---

## 3. Repository Directory Structure

```text
Project Exam AI/
├── prisma/
│   ├── schema.prisma                # SQLite data model (13 models)
│   └── dev.db                       # Local SQLite database file
├── public/                          # Static SVG assets
├── src/
│   ├── app/
│   │   ├── globals.css              # Global Tailwind & theme styles
│   │   ├── layout.tsx               # Root App Router layout
│   │   ├── page.tsx                 # Landing page
│   │   ├── login/page.tsx           # User sign-in page
│   │   ├── signup/page.tsx          # User registration page
│   │   ├── dashboard/page.tsx       # Main student dashboard
│   │   ├── subjects/page.tsx        # Subject CRUD, AI import modal, unit/topic explorer
│   │   ├── syllabus/page.tsx        # Universal AI syllabus extraction, review/edit & tree viewer
│   │   ├── materials/page.tsx       # Study notes & PDF uploads
│   │   ├── past-papers/
│   │   │   ├── page.tsx             # Past exam paper upload & question extraction
│   │   │   ├── trends/page.tsx      # Historical frequency & exam trend analytics
│   │   │   └── practice/page.tsx    # Historical pattern practice generator
│   │   ├── quiz/
│   │   │   ├── generate/page.tsx    # AI quiz configuration & generation
│   │   │   └── [id]/page.tsx        # Interactive quiz runner & results breakdown
│   │   ├── study-plan/page.tsx      # Adaptive study schedule & task tracker
│   │   ├── mistakes/page.tsx        # Mistake review log & re-practice
│   │   ├── analytics/page.tsx       # Performance charts & topic mastery breakdown
│   │   ├── tutor/page.tsx           # Persistent multi-turn AI Tutor chat interface
│   │   ├── profile/page.tsx         # User profile & daily study hours settings
│   │   └── api/                     # Next.js Route Handlers (see 03-API-REFERENCE.md)
│   ├── components/
│   │   ├── DashboardLayout.tsx      # Authenticated shell with sidebar & header
│   │   ├── Header.tsx               # Top bar navigation & user status
│   │   ├── Sidebar.tsx              # Study Portal navigation drawer
│   │   └── SyllabusImportModal.tsx  # Reusable modal for universal syllabus import & review
│   └── lib/
│       ├── prisma.ts                # Singleton PrismaClient instance
│       ├── auth.ts                  # bcrypt hashing, JWT signing/verification, getCurrentUser()
│       ├── pdf.ts                   # pdf-parse v1/v2 text extraction & scanned PDF detection
│       ├── performance.ts           # Accuracy classification, exam priority & adaptive plan updater
│       └── ai/
│           └── service.ts           # Gemini API integration + domain-independent deterministic fallbacks
├── package.json
├── tsconfig.json
├── next.config.ts
└── eslint.config.mjs
```
