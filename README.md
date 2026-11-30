# PlagiaGuard — AI-Based Plagiarism & Similarity Detection System

**MERN stack** · JavaScript only · Local AI (Transformers.js — no API keys)

## Project Structure
```
college-project/
├── backend/          # Node.js + Express + MongoDB (Mongoose)
│   ├── controllers/  # Auth, Documents, Assignments, Similarity Engine
│   ├── models/       # User, Document, Assignment, ComparisonHistory
│   ├── middleware/   # JWT auth, role guards, file upload
│   └── scripts/      # seedAdmin.js — create the admin account
└── frontend/         # React 19 + Vite + Tailwind CSS 4
```

## Prerequisites
- Node.js v18+
- MongoDB running locally on port 27017

## Configuration

Create `backend/.env` (never commit this file):
```env
MONGO_URI=mongodb://127.0.0.1:27017/plagiaguard
JWT_SECRET=replace-with-a-long-random-secret
PORT=5000
CLIENT_URL=http://localhost:5173
```

Set `ADMIN_EMAIL` and optionally `ADMIN_PASSWORD` in this file before seeding.
If no password is supplied, the seed command generates a random one-time
password for a new account. Re-running it without `ADMIN_PASSWORD` preserves an
existing password; set `ADMIN_PASSWORD` to explicitly create or reset it.

## Setup & Run

### 1. Backend
```bash
cd backend
npm install
npm run seed:admin     # create the initial admin account
npm start              # server: http://localhost:5000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev            # app: http://localhost:5173
```

## Roles & Login

| Role | How to get the account | What they see |
|---|---|---|
| **Admin** | `npm run seed:admin` (backend) → use the configured or generated credentials | Admin dashboard: manage users/roles, system analytics |
| **Teacher** | Register → pick **Teacher** | Assignments, submissions, batch plagiarism checks, analytics |
| **Student** | Register → pick **Student** | Upload & scan documents, join assignments, results |

The admin can promote/demote any user from the **Admin → Users** tab.
Public registration only creates student or teacher accounts.

## Features
- Hybrid AI engine: **all-MiniLM-L6-v2** semantic embeddings (local ONNX via
  Transformers.js) + TF-IDF cosine + Jaccard + n-gram + exact-phrase matching
- Sentence-level **and** paragraph-level plagiarism analysis
- Paraphrase detection, similarity heatmap, side-by-side comparison
- Multiple document batch check + plagiarism **network graph**
- Assignments: join codes, reference documents, student submissions
- AI-content likelihood (heuristic — clearly disclaimed, never auto-flagged)
- Exports: PDF, CSV, JSON reports
- Comparison history
- Dark / light theme, fully responsive (sidebar on desktop, drawer on mobile)
- Security: JWT, role guards, rate limiting, helmet, file-type/size validation

Similarity scores are computed from document analysis and are not certainty
claims. The separate AI-content score is a heuristic estimate, not a definitive
classifier, and is never treated as plagiarism.

## API Overview

The frontend uses the Vite `/api` proxy to reach the backend on port `5000`.
Authenticated endpoints require `Authorization: Bearer <token>`.

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/auth/register` | Register a student or teacher |
| `POST` | `/api/auth/login` | Sign in and receive a JWT |
| `POST` | `/api/documents/upload` | Upload and analyze a document |
| `POST` | `/api/documents/compare` | Compare two owned documents |
| `POST` | `/api/documents/batch` | Compare 2–10 owned documents |
| `GET` | `/api/documents/history` | Retrieve comparison history |
| `POST` | `/api/assignments` | Create an assignment (teacher/admin) |
| `POST` | `/api/assignments/join` | Join an assignment (student) |

### Troubleshooting API 404s

After pulling code or changing backend routes, restart the backend from the
`backend` directory with `npm start` (or `npm run dev` if Nodemon is installed).
A backend process that was started before the route changes will continue serving its old routes.
For example, `/api/documents/compare` is registered by the current backend;
a `401` means the route was reached but the request needs valid authentication.

## Validation

From `frontend`, run `npm run build` for a production build and `npm run lint`
for lint checks.

## Upgrading from the old Gemini engine
If your documents were analysed with the old Gemini embeddings (3072-dim),
click **Migrate AI** (teacher/admin, dashboard header) once to re-embed them
with the local model. New uploads do this automatically.
