# StudyPilot AI

A production-grade, AI-powered personal study assistant for school and college students built with **React + Vite + Tailwind CSS**, **Node.js + Express**, **Supabase (PostgreSQL + Auth + Storage + RLS)**, and **Google Gemini (`@google/genai`)**.

## Features

- **Authentication & Personalization:** Sign up, login, logout, student profile preferences, daily study goal, default explanation level, light/dark theme persistence, and strict multi-tenant RLS isolation.
- **Personalized Dashboard:** Greeting banner, daily study goal ring, streak counter, weekly progress chart, upcoming exam countdowns, today's schedule, pending tasks, recent materials, and quick actions.
- **AI Study Assistant (`/assistant`):** Multi-turn Gemini chat with **Beginner / Intermediate / Advanced** modes, optional PDF/TXT material grounding, practice question toggle, markdown rendering, and persistent conversation history.
- **Materials & Smart Notes (`/materials`):** Drag-and-drop PDF/TXT upload (up to 10 MB), server-side text extraction with `pdf-parse`, Supabase Storage archiving, and Gemini-powered Smart Notes (summary, key concepts, definitions, structured sections) with editing and search.
- **AI Quiz Generator (`/quizzes`):** Generate MCQ, True/False, or Mixed quizzes (3–20 questions, Easy/Medium/Hard) from uploaded materials or custom topics. Interactive quiz runner with instant feedback, explanations, score breakdown, and persistent history.
- **Smart Flashcards (`/flashcards`):** Generate flashcard decks (4–25 cards) with smooth 3D CSS flip animation, `Known` / `Need Revision` persistence, and **Revision Mode** filtering.
- **Study Planner (`/planner`):** Color-coded subjects, task/assignment/exam CRUD, Daily View, and interactive Calendar Month View.
- **Pomodoro Focus Timer (`/timer`):** Customizable focus/short-break/long-break durations, subject & task tagging, automatic session logging, streak updates, and focus history.
- **Progress Analytics (`/analytics`):** Interactive Recharts visualizations (7d/30d area trend, task completion donut, subject hours vs target bar chart, and quiz performance line chart).

## Folder Structure

```text
studypilot AI/
├── client/                  # React + Vite + Tailwind CSS frontend
│   ├── src/
│   │   ├── components/      # UI primitives & layout shell
│   │   ├── context/         # AuthContext, ThemeContext, ToastContext
│   │   ├── lib/             # supabaseClient, apiClient, validators
│   │   └── pages/           # All 11 application routes
│   ├── .env.example
│   └── package.json
├── server/                  # Node.js + Express + Gemini API backend
│   ├── src/
│   │   ├── lib/             # supabaseAdmin, gemini, pdfParser
│   │   ├── middleware/      # requireAuth, rateLimiter, errorHandler
│   │   ├── routes/          # 10 REST API route modules
│   │   ├── schemas/         # Zod validation schemas
│   │   └── index.js
│   ├── .env.example
│   └── package.json
├── supabase/
│   └── schema.sql           # Complete PostgreSQL schema, triggers, RLS, storage bucket
└── package.json
```

## Setup Instructions

### 1. Provision Supabase

1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and execute the entire contents of [`supabase/schema.sql`](supabase/schema.sql).
   - This creates all 12 tables, indexes, the `handle_new_user()` profile trigger, strict **Row Level Security** policies on every table, and the private `study-materials` storage bucket.
3. From **Project Settings → API**, copy:
   - `Project URL`
   - `anon public` key (for `client/.env`)
   - `service_role` key (for `server/.env` **ONLY** — never put this in `client/.env`!)

### 2. Configure Environment Variables

**Backend (`server/.env`):** copy `server/.env.example` to `server/.env` and fill in:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

**Frontend (`client/.env`):** copy `client/.env.example` to `client/.env` and fill in:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_BASE_URL=http://localhost:5000/api
```

### 3. Install Dependencies (if not already installed)

```powershell
npm.cmd --prefix server install
npm.cmd --prefix client install
```

### 4. Run Both Servers

In terminal 1 (Backend API):
```powershell
npm.cmd run dev:server
```
Backend runs at `http://localhost:5000` (health check: `GET http://localhost:5000/api/health`).

In terminal 2 (Frontend Vite app):
```powershell
npm.cmd run dev:client
```
Frontend runs at `http://localhost:5173`.

## Security Highlights

- `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` live exclusively on the Express server.
- Every `/api/*` endpoint (except `/api/health`) validates the Supabase Bearer JWT via `supabaseAdmin.auth.getUser(token)` and strictly scopes queries to `req.user.id`.
- `helmet`, strict `cors` (`CLIENT_URL`), and `express-rate-limit` (100 req/15m globally, 20 req/15m on AI generation endpoints).
- `multer` enforces a 10 MB size cap and strict `.pdf`/`.txt` allowlist.
- All user inputs and Gemini JSON outputs are validated with **Zod** before database persistence.
