# Setup, Configuration & Development Guide

## 1. Prerequisites

- **Node.js:** v20+ (per `@types/node: ^20` and Next.js `16.3.8`)
- **npm** (or compatible Node package manager)

---

## 2. Environment Variables (`.env`)

Configure a `.env` file in the project root (`Project Exam AI/.env`) with the following keys:

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | SQLite connection string for Prisma (e.g., `file:./dev.db`). |
| `JWT_SECRET` | Recommended | Secret key used to sign/verify `prepai_session` JWT cookies. Defaults to a dev fallback in `src/lib/auth.ts` if omitted. |
| `GEMINI_API_KEY` | Optional (for live LLM) | Server-side Google Gemini API key used by `src/lib/ai/service.ts`. When omitted or unavailable, PrepAI automatically switches to its local deterministic/heuristic engine. |
| `OPENAI_API_KEY` | Optional | Present in `.env` configuration template. |
| `NODE_ENV` | Automatic | Set to `production` when running production builds (enables `Secure` cookie flag). |

> **Security Note:** Never expose API keys to client components (`NEXT_PUBLIC_*`). All AI calls run exclusively inside Next.js Server Route Handlers (`src/app/api/**`) via `src/lib/ai/service.ts`.

---

## 3. Installation & Database Initialization

```bash
# 1. Install dependencies
npm install

# 2. Generate Prisma Client and sync SQLite schema
npx prisma generate
npx prisma db push
```

---

## 4. Available NPM Scripts (`package.json`)

| Command | Underlying Script | Purpose |
|---|---|---|
| `npm run dev` | `next dev` | Starts local Next.js development server on `http://localhost:3000`. |
| `npm run build` | `next build` | Builds the production Next.js bundle. |
| `npm run start` | `next start` | Runs the compiled production server. |
| `npm run lint` | `eslint` | Runs ESLint (`eslint-config-next` `16.3.8`) across the codebase. |
| `npx tsc --noEmit` | TypeScript compiler | Verifies strict TypeScript compilation across `src/`. |

---

## 5. Downstream Feature Compatibility

Because the Universal Syllabus Extraction pipeline persists all extracted curricula directly into standard `Subject`, `Unit`, and `Topic` tables:
- **Quiz Generator (`/quiz/generate`)** reads any saved subject, section, and topic dynamically across any discipline.
- **AI Tutor (`/tutor`)** grounds explanations in the student's actual subjects and uploaded `StudyMaterial` records.
- **Past Papers (`/past-papers`)** maps historical questions to the student's real syllabus topics.
- **Study Plan (`/study-plan`)** and **Performance Analytics (`/analytics`)** schedule and track real topic mastery without hard-coded subject assumptions.
